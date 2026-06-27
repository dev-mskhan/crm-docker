import { Queue } from "bullmq";
import { redisConnection } from "../config/redis.js";

export type EmailJob = {
  type: string;
  to: string;
  name?: string;
  token?: string;
  expiresAt?: string;
  password?: string;
};

const emailQueue = new Queue<EmailJob>("email_queue", {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: 100,
  },
});

export const enqueueEmail = async (job: EmailJob): Promise<void> => {
  await emailQueue.add(job.type, job, {
    removeOnComplete: true,
    removeOnFail: 100,
  });
};

export default { enqueueEmail };
