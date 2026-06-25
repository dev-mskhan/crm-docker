import { dequeueEmail } from "../utils/emailQueue.js";
import { sendMail } from "../utils/mailer.js";
import logger from "../utils/logger.js";

const processJob = async () => {
  while (true) {
    try {
      const job = await dequeueEmail();
      if (!job) continue;

      if (job.type === "verifyEmail") {
        const verifyLink = `${process.env.CLIENT_ORIGIN}/verify-email?token=${job.token}&email=${encodeURIComponent(job.to)}`;
        const html = `<p>Hello ${job.name || "user"},</p><p>Please verify your email by clicking <a href="${verifyLink}">here</a>.</p><p>Or use this code: <strong>${job.token}</strong></p>`;
        await sendMail(job.to, "Verify your email", html);
      } else if (job.type === "inviteEmployee") {
        const html = `<p>Hello ${job.name || "employee"},</p><p>You have been invited. Login with email: <strong>${job.to}</strong> and password: <strong>${job.password}</strong></p>`;
        await sendMail(job.to, "You are invited", html);
      }
    } catch (err) {
      logger.error({ err }, "Email worker error");
      // short delay before retry
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
};

processJob().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Email worker crashed", err);
  process.exit(1);
});
