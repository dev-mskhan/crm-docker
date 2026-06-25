import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().default(5000),
    MONGO_URI: z.string().min(1).optional(),
    REDIS_URL: z.string().min(1).optional(),
    MONGO_APP_USER: z.string().min(1).optional(),
    MONGO_APP_PASSWORD: z.string().min(1).optional(),
    MONGO_DB_NAME: z.string().min(1).optional(),
    REDIS_PASSWORD: z.string().min(1).optional(),
    ACCESS_TOKEN_SECRET: z.string().min(1),
    REFRESH_TOKEN_SECRET: z.string().min(1),
    ACCESS_TOKEN_EXPIRES_IN: z.string().min(1),
    REFRESH_TOKEN_EXPIRES_IN: z.string().min(1),
    COOKIE_SECRET: z.string().min(16),
    CLIENT_ORIGIN: z.string().url(),
  })
  .superRefine((val, ctx) => {
    if (!val.MONGO_URI && (!val.MONGO_APP_USER || !val.MONGO_APP_PASSWORD || !val.MONGO_DB_NAME)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "MONGO_URI or MONGO_APP_USER/MONGO_APP_PASSWORD/MONGO_DB_NAME is required",
      });
    }

    if (!val.REDIS_URL && !val.REDIS_PASSWORD) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "REDIS_URL or REDIS_PASSWORD is required",
      });
    }
  });

const parseResult = envSchema.safeParse(process.env);

if (!parseResult.success) {
  console.error("Environment validation failed:", parseResult.error.format());
  process.exit(1);
}

const data = parseResult.data;

const mongoUri =
  data.MONGO_URI ??
  `mongodb://${data.MONGO_APP_USER}:${data.MONGO_APP_PASSWORD}@localhost:27017/${data.MONGO_DB_NAME}`;
const redisUrl = data.REDIS_URL ?? `redis://:${data.REDIS_PASSWORD}@localhost:6379`;

export const env = {
  ...data,
  MONGO_URI: mongoUri,
  REDIS_URL: redisUrl,
};
