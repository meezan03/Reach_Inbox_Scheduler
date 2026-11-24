import nodemailer from "nodemailer";
import { env } from "../config/env";

if (!env.SMTP_USER || !env.SMTP_PASS) {
  throw new Error("SMTP_USER and SMTP_PASS must be configured");
}

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

export async function sendEmail(
  recipient: string,
  subject: string,
  body: string
) {
  const info = await transporter.sendMail({
    from: env.SMTP_FROM,
    to: recipient,
    subject,
    text: body,
  });

  return {
    messageId: info.messageId,
    previewUrl: nodemailer.getTestMessageUrl(info),
  };
}

export async function verifySmtpConnection() {
  await transporter.verify();
  console.log("SMTP connection verified successfully!");
}
