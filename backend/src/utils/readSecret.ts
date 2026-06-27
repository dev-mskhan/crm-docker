import { existsSync, readFileSync } from "node:fs";

/**
 * The directory where Docker Swarm mounts each secret as a separate file.
 * The mount is a RAM-backed tmpfs — the secret is never written to disk.
 * Each secret named "redis_password" appears as /run/secrets/redis_password.
 */
const SECRETS_DIR = "/run/secrets";

/**
 * Read a secret value using a three-layer fallback strategy:
 *
 *  Layer 1 → /run/secrets/{name}
 *            Docker Swarm tmpfs mount. Present in production Swarm deployments.
 *
 *  Layer 2 → process.env[NAME_UPPERCASED]
 *            Environment variable. Used in development, CI, and docker-compose
 *            (non-Swarm) setups where secrets files are not mounted.
 *
 *  Layer 3 → Error (production) | empty string (development)
 *            Neither source was available.
 *
 * Naming convention:
 *   Secret name   →  env-var fallback
 *   "redis_password"  →  REDIS_PASSWORD
 *   "access_token_secret"  →  ACCESS_TOKEN_SECRET
 *
 * @param name  Secret name exactly as created with `docker secret create`.
 * @returns     The trimmed secret value.
 * @throws      Error in production when the secret cannot be found anywhere.
 */
export function readSecret(name: string): string {
  const secretPath = `${SECRETS_DIR}/${name}`;

  // ── Layer 1: Docker secret file (/run/secrets/) ───────────────────────────
  if (existsSync(secretPath)) {
    const value = readFileSync(secretPath, "utf8").trim();
    if (value.length > 0) {
      return value;
    }
    // File exists but is empty — fall through to env-var fallback
  }

  // ── Layer 2: Environment variable fallback ────────────────────────────────
  // noUncheckedIndexedAccess makes process.env[key] → string | undefined
  const envKey = name.toUpperCase();
  const envValue = process.env[envKey];

  if (envValue !== undefined && envValue.trim().length > 0) {
    return envValue.trim();
  }

  // ── Layer 3: Neither source found ─────────────────────────────────────────
  const isDev =
    (process.env["NODE_ENV"] ?? "development") !== "production";

  if (isDev) {
    // In development it is acceptable to start without every secret.
    // Callers will receive an empty string and can degrade gracefully.
    return "";
  }

  // In production a missing required secret is always a hard failure.
  // The message is deliberately verbose to help ops engineers debug fast.
  throw new Error(
    `[readSecret] Required secret "${name}" is not available.\n` +
      `  Checked Docker secret : ${secretPath}\n` +
      `  Checked env variable  : ${envKey}\n` +
      `  Resolution: run  bash scripts/create-secrets.sh  to create Docker ` +
      `secrets, or set ${envKey} as an environment variable.`,
  );
}
