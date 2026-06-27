import { Redis } from "ioredis";
import logger from "../utils/logger.js";
import { env } from "./env.js";

const redisUrl = new URL(env.REDIS_URL);

export const redisClient = new Redis(env.REDIS_URL);

export const redisConnection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port) || 6379,
  password: redisUrl.password || undefined,
  maxRetriesPerRequest: null,
};

const handleError = (error: Error) => {
  logger.error({ err: error }, "Redis connection error");
};

redisClient.on("error", handleError);

export const getOrSet = async <T>(
  key: string,
  ttl: number,
  fetcher: () => Promise<T>,
): Promise<T> => {
  const cached = await redisClient.get(key);
  if (cached) return JSON.parse(cached) as T;

  const value = await fetcher();
  await redisClient.set(key, JSON.stringify(value), "EX", ttl);
  return value;
};

export const setRefreshToken = async (
  userId: string,
  token: string,
): Promise<void> => {
  await redisClient.set(`refresh:${userId}`, token, "EX", 7 * 24 * 60 * 60);
};

export const getRefreshToken = async (
  userId: string,
): Promise<string | null> => {
  return redisClient.get(`refresh:${userId}`);
};

export const deleteRefreshToken = async (userId: string): Promise<void> => {
  await redisClient.del(`refresh:${userId}`);
};
