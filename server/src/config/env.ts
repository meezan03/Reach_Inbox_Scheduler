import dotenv from "dotenv";

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT) || 5000,

  NODE_ENV: process.env.NODE_ENV || "development",

  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",

  DATABASE_URL: process.env.DATABASE_URL || "",

  REDIS_HOST: process.env.REDIS_HOST || "127.0.0.1",

  REDIS_PORT: Number(process.env.REDIS_PORT) || 6379,

  REDIS_PASSWORD: process.env.REDIS_PASSWORD || undefined,

  REDIS_TLS: process.env.REDIS_TLS === "true",

  DEV_USER_EMAIL: process.env.DEV_USER_EMAIL || "demo@reachinbox.local",
  DEV_USER_NAME: process.env.DEV_USER_NAME || "ReachInbox Demo User",

  EMAIL_SEND_DELAY_MS: Number(process.env.EMAIL_SEND_DELAY_MS) || 2000,

  WORKER_CONCURRENCY: Number(process.env.WORKER_CONCURRENCY) || 5,

  SMTP_HOST: process.env.SMTP_HOST || "smtp.ethereal.email",
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || "",
  SMTP_PASS: process.env.SMTP_PASS || "",
  SMTP_FROM: process.env.SMTP_FROM || "ReachInbox Demo",

  GLOBAL_HOURLY_LIMIT: Number(process.env.GLOBAL_HOURLY_LIMIT ?? 100),
  SENDER_HOURLY_LIMIT: Number(process.env.SENDER_HOURLY_LIMIT ?? 20),
  HOURLY_WINDOW_MS: Number(process.env.HOURLY_WINDOW_MS ?? 3600000),

  SLACK_CLIENT_ID: process.env.SLACK_CLIENT_ID || "",
  SLACK_CLIENT_SECRET: process.env.SLACK_CLIENT_SECRET || "",
  SLACK_REDIRECT_URI:
    process.env.SLACK_REDIRECT_URI ||
    "http://localhost:5000/api/slack/callback",
  SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN || "",
  SLACK_NOTIFICATION_CHANNEL_ID:
    process.env.SLACK_NOTIFICATION_CHANNEL_ID || "",

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",

  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || "",

  GMAIL_REDIRECT_URI:
    process.env.GMAIL_REDIRECT_URI ||
    "https://reachinbox-backend-ojbh.onrender.com/api/gmail/callback",

  GMAIL_TOKEN_ENCRYPTION_KEY: process.env.GMAIL_TOKEN_ENCRYPTION_KEY || "",


  JWT_SECRET: process.env.JWT_SECRET || "",

  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",

  RESEND_API_KEY: process.env.RESEND_API_KEY || "",
  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || "",
};
