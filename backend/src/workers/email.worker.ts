import { Worker, Job } from "bullmq";
import { redisConnection } from "../config/redis.js";
import { sendMail } from "../utils/mailer.js";
import logger from "../utils/logger.js";
import type { EmailJob } from "../utils/emailQueue.js";

export const emailWorker = new Worker<EmailJob, void, string>(
  "email_queue",
  async (job: Job<EmailJob, void, string>) => {
    const data = job.data;

    if (data.type === "verifyEmail") {
      const verifyLink = `${process.env.CLIENT_ORIGIN}/verify-email?token=${data.token}&email=${encodeURIComponent(data.to)}`;
      const html = `<p>Hello ${data.name || "user"},</p><p>Please verify your email by clicking <a href="${verifyLink}">here</a>.</p><p>Or use this code: <strong>${data.token}</strong></p>`;
      await sendMail(data.to, "Verify your email", html);
    } else if (data.type === "inviteEmployee") {
      const html = `<p>Hello ${data.name || "employee"},</p><p>You have been invited. Login with email: <strong>${data.to}</strong> and password: <strong>${data.password}</strong></p>`;
      await sendMail(data.to, "You are invited", html);
    }
  },
  {
    connection: redisConnection,
    autorun: true,
  },
);

emailWorker.on("completed", (job) => {
  logger.info({ jobId: job.id, name: job.name }, "Email job completed");
});

emailWorker.on("failed", (job, err) => {
  logger.error({ jobId: job?.id, name: job?.name, err }, "Email job failed");
});

emailWorker.on("error", (err) => {
  logger.error({ err }, "Email worker error");
});
