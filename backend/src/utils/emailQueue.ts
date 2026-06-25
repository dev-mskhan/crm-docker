import { redisClient } from "../config/redis.js";

export type EmailJob = {
  type: string;
  to: string;
  name?: string;
  token?: string;
  expiresAt?: string;
  password?: string;
};

export const enqueueEmail = async (job: EmailJob): Promise<void> => {
  await redisClient.rpush("email_queue", JSON.stringify(job));
};

export const dequeueEmail = async (): Promise<EmailJob | null> => {
  const res = await redisClient.blpop("email_queue", 0);
  if (!res) return null;
  const payload = Array.isArray(res) ? res[1] : res;
  return JSON.parse(payload) as EmailJob;
};

export default { enqueueEmail, dequeueEmail };
