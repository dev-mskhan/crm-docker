import nodemailer from "nodemailer";
import logger from "./logger.js";
import dotenv from "dotenv";

dotenv.config();

const host = process.env.SMTP_HOST;
const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;

let transporter: nodemailer.Transporter;

export const initMailer = async () => {
  if (host && port && user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      auth: { user, pass },
    });
  } else {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
    logger.info(
      { url: nodemailer.getTestMessageUrl as unknown },
      "Using Ethereal test account for email",
    );
  }
};

export const sendMail = async (to: string, subject: string, html: string) => {
  if (!transporter) await initMailer();
  const fromAddress =
    process.env.MAIL_FROM || process.env.SMTP_FROM || "no-reply@example.com";
  const info = await transporter.sendMail({
    from: fromAddress,
    to,
    subject,
    html,
  });
  logger.info({ messageId: info.messageId, to }, "Email sent");
  // If using ethereal, log preview URL
  const preview = nodemailer.getTestMessageUrl(info);
  if (preview) logger.info({ preview }, "Ethereal preview URL");
};

export default { initMailer, sendMail };
