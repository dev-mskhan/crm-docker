import dotenv from "dotenv";
import { z } from "zod";
import { readSecret } from "../utils/readSecret.js";

// Load .env when present (development / docker-compose).
// In production Swarm, the file won't exist and dotenv does nothing silently.
dotenv.config();

// =============================================================================
// Step 1 — Read sensitive values via Docker secrets (or env-var fallback)
// =============================================================================
// readSecret() checks /run/secrets/{name} first (Swarm tmpfs, never on disk),
// then falls back to the matching uppercased env var (dev / CI), then throws
// in production if neither source is found.

const ACCESS_TOKEN_SECRET = readSecret("access_token_secret");
const REFRESH_TOKEN_SECRET = readSecret("refresh_token_secret");
const COOKIE_SECRET = readSecret("cookie_secret");
const MONGO_ROOT_PASSWORD = readSecret("mongo_root_password");
const MONGO_APP_PASSWORD = readSecret("mongo_app_password");
const REDIS_PASSWORD = readSecret("redis_password");

// =============================================================================
// Step 2 — Validate non-sensitive values from process.env with Zod
// =============================================================================
// Only values that are safe to appear in `docker inspect` / process list
// go through Zod.  Secrets never flow through process.env in production.

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),

    PORT: z.coerce.number().default(5000),

    // Optional pre-built connection strings.
    // When absent, they are constructed below from their individual parts.
    MONGO_URI: z.string().min(1).optional(),
    REDIS_URL: z.string().min(1).optional(),

    // Non-sensitive Mongo identifiers (user and db name are not passwords)
    MONGO_APP_USER: z.string().min(1).optional(),
    MONGO_DB_NAME: z.string().min(1).optional(),

    // Token expiry durations — not secret (just time strings like "15m")
    ACCESS_TOKEN_EXPIRES_IN: z.string().min(1),
    REFRESH_TOKEN_EXPIRES_IN: z.string().min(1),

    // Non-sensitive runtime config
    CLIENT_ORIGIN: z.string().url(),
  })
  .superRefine((val, ctx) => {
    // MongoDB: either a full URI or all three individual parts must be present.
    // MONGO_APP_PASSWORD comes from secrets, so check it here directly.
    if (
      !val.MONGO_URI &&
      (!val.MONGO_APP_USER || !MONGO_APP_PASSWORD || !val.MONGO_DB_NAME)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Provide MONGO_URI  or  all of: MONGO_APP_USER, mongo_app_password " +
          "secret (or MONGO_APP_PASSWORD env var), MONGO_DB_NAME.",
      });
    }

    // Redis: either a full URL or the password secret must be present.
    if (!val.REDIS_URL && !REDIS_PASSWORD) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Provide REDIS_URL  or  the redis_password secret " +
          "(or REDIS_PASSWORD env var).",
      });
    }
  });

const parseResult = envSchema.safeParse(process.env);

if (!parseResult.success) {
  console.error("Environment validation failed:", parseResult.error.format());
  process.exit(1);
}

const data = parseResult.data;

// =============================================================================
// Step 3 — Enforce required secrets in production
// =============================================================================
// readSecret() already throws in production when a secret is missing, but this
// second check provides a single consolidated error listing ALL missing secrets
// at once, rather than failing one at a time.

if (data.NODE_ENV === "production") {
  const required: Array<[string, string]> = [
    ["access_token_secret", ACCESS_TOKEN_SECRET],
    ["refresh_token_secret", REFRESH_TOKEN_SECRET],
    ["cookie_secret", COOKIE_SECRET],
    ["mongo_app_password", MONGO_APP_PASSWORD],
    ["redis_password", REDIS_PASSWORD],
  ];

  const missing = required
    .filter(([, value]) => value.trim().length === 0)
    .map(([name]) => name);

  if (missing.length > 0) {
    console.error(
      "[env] The following secrets are missing in production:",
      missing.join(", "),
    );
    console.error("  Fix: bash scripts/create-secrets.sh");
    process.exit(1);
  }
}

// =============================================================================
// Step 4 — Build connection strings (combine env config + secrets)
// =============================================================================

const mongoUri =
  data.MONGO_URI ??
  `mongodb://${data.MONGO_APP_USER ?? ""}:${MONGO_APP_PASSWORD}` +
    `@mongodb:27017/${data.MONGO_DB_NAME ?? ""}`;

const redisUrl = data.REDIS_URL ?? `redis://:${REDIS_PASSWORD}@redis:6379`;

// =============================================================================
// Step 5 — Export unified env object
// =============================================================================
// Consumers import from here: import { env } from "../config/env.js"
// The shape is identical to before — no other files need to change.

export const env = {
  // ── Non-sensitive (from process.env via Zod) ───────────────────────────────
  NODE_ENV: data.NODE_ENV,
  PORT: data.PORT,
  CLIENT_ORIGIN: data.CLIENT_ORIGIN,
  ACCESS_TOKEN_EXPIRES_IN: data.ACCESS_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_EXPIRES_IN: data.REFRESH_TOKEN_EXPIRES_IN,
  MONGO_APP_USER: data.MONGO_APP_USER,
  MONGO_DB_NAME: data.MONGO_DB_NAME,

  // ── Connection strings (contain secrets but are already combined) ──────────
  MONGO_URI: mongoUri,
  REDIS_URL: redisUrl,

  // ── Secrets (from readSecret → /run/secrets/ or env-var fallback) ─────────
  ACCESS_TOKEN_SECRET,
  REFRESH_TOKEN_SECRET,
  COOKIE_SECRET,
  MONGO_ROOT_PASSWORD,
  MONGO_APP_PASSWORD,
  REDIS_PASSWORD,
} as const;
