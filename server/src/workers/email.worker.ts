import { sendSlackRateLimitNotification } from "../services/slack.service";
import { DelayedError, Worker } from "bullmq";
import { prisma } from "../config/prisma";
import { redisConnection } from "../config/redis";
import { env } from "../config/env";
import { sendEmail } from "../services/mail.service";
import type { EmailJobData } from "../queues/email.queue";
import { checkEmailRateLimit } from "../services/rate-limit.service";

export const emailWorker = new Worker<EmailJobData>(
  "email-queue",
  async (job) => {
    const { emailId, recipient, subject, body } = job.data;

    // Check global and per-sender hourly limits.
    const rateLimit = await checkEmailRateLimit(job.data.senderId, emailId);

    if (!rateLimit.allowed) {
      const retryAt = Date.now() + rateLimit.retryAfterMs;

      console.log(
        `Rate limit reached. Rescheduling email ${emailId} for ${new Date(retryAt).toISOString()}`
      );

      await sendSlackRateLimitNotification(
        job.data.senderId,
        emailId,
        rateLimit.retryAfterMs
      );
      await job.moveToDelayed(retryAt, job.token!);
      throw new DelayedError();
    }

    console.log("--------------------------------");
    console.log("Processing email:", emailId);

    // Claim the email only if it is still scheduled.
    const claim = await prisma.email.updateMany({
      where: {
        id: emailId,
        status: "SCHEDULED",
      },
      data: {
        status: "PROCESSING",
        errorMessage: null,
      },
    });

    if (claim.count === 0) {
      console.log("Email already processed or unavailable:", emailId);
      return { skipped: true, emailId };
    }

    try {
      const result = await sendEmail(recipient, subject, body);

      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: "SENT",
          sentAt: new Date(),
          errorMessage: null,
        },
      });

      console.log("Email sent successfully!");
      console.log("Message ID:", result.messageId);
      console.log("Ethereal preview:", result.previewUrl);

      return {
        success: true,
        emailId,
        messageId: result.messageId,
        previewUrl: result.previewUrl,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown SMTP error";

      const totalAttempts = job.opts.attempts ?? 1;
      const isFinalAttempt = job.attemptsMade + 1 >= totalAttempts;

      await prisma.email.update({
        where: { id: emailId },
        data: {
          status: isFinalAttempt ? "FAILED" : "SCHEDULED",
          failedAt: isFinalAttempt ? new Date() : null,
          errorMessage: message,
        },
      });

      console.error("Email delivery failed:", message);
      throw error;
    }
  },
  {
    connection: redisConnection,
    concurrency: env.WORKER_CONCURRENCY,
    limiter: {
      max: 1,
      duration: env.EMAIL_SEND_DELAY_MS,
    },
  },
);

emailWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

emailWorker.on("failed", (job, error) => {
  console.error(`Job ${job?.id} failed:`, error.message);
});

emailWorker.on("error", (error) => {
  console.error("Worker error:", error);
});

console.log(`Email worker started. Concurrency: ${env.WORKER_CONCURRENCY}`);
