import { Redis } from "ioredis";
import logger from "../utils/logger.js";
import { env } from "./env.js";

export const redisClient = new Redis(env.REDIS_URL);

redisClient.on("error", (error: Error) => {
  logger.error({ err: error }, "Redis connection error");
});

export const getOrSet = async <T>(
  key: string,
  ttl: number,
  fetcher: () => Promise<T>
): Promise<T> => {
  const cached = await redisClient.get(key);

  if (cached) {
    return JSON.parse(cached) as T;
  }

  const value = await fetcher();
  await redisClient.set(key, JSON.stringify(value), "EX", ttl);
  return value;
};

export const setRefreshToken = async (userId: string, token: string): Promise<void> => {
  await redisClient.set(`refresh:${userId}`, token, "EX", 7 * 24 * 60 * 60);
};

export const getRefreshToken = async (userId: string): Promise<string | null> => {
  return redisClient.get(`refresh:${userId}`);
};

export const deleteRefreshToken = async (userId: string): Promise<void> => {
  await redisClient.del(`refresh:${userId}`);
};
