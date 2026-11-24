
import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";
import { env } from "../config/env";

export interface EmailJobData {
  emailId: string;
  senderId: string;
  recipient: string;
  subject: string;
  body: string;
  scheduledAt: string;
}

export const emailQueue = new Queue<EmailJobData>(
  "email-queue",
  {
    connection: redisConnection,

    defaultJobOptions: {
      attempts: 3,

      backoff: {
        type: "exponential",
        delay: 5000,
      },

      removeOnComplete: {
        age: 86400,
        count: 1000,
      },

      removeOnFail: false,
    },
  }
);

export async function scheduleEmail(
  emailData: EmailJobData
) {
  const scheduledTime = new Date(emailData.scheduledAt).getTime();

  if (!Number.isFinite(scheduledTime)) {
    throw new Error("Invalid scheduled email date");
  }

  const delay = Math.max(0, scheduledTime - Date.now());

  const job = await emailQueue.add(
    "send-email",
    emailData,
    {
      jobId: emailData.emailId,
      delay,
    }
  );

  return job;
}
