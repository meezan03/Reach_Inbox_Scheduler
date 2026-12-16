import { searchEmails } from "../services/elasticsearch.service";
import { Router } from "express";
import { z } from "zod";

import { prisma } from "../config/prisma";
import { scheduleEmail } from "../queues/email.queue";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";

const router = Router();

const createEmailSchema = z.object({
  recipient: z.string().email("Enter a valid recipient email"),
  subject: z.string().trim().min(1).max(255),
  body: z.string().trim().min(1),
  scheduledAt: z.coerce
    .date()
    .refine(
      (date) => date.getTime() > Date.now(),
      "Scheduled time must be in the future",
    ),
});

// POST /api/emails
router.post("/", async (req: AuthenticatedRequest, res) => {
  let emailId: string | undefined;
  let queuedJob: Awaited<ReturnType<typeof scheduleEmail>> | undefined;

  try {
    const parsed = createEmailSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid email details",
        errors: parsed.error.flatten(),
      });
    }

    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // First persist the email in PostgreSQL.
    const email = await prisma.email.create({
      data: {
        recipient: parsed.data.recipient,
        subject: parsed.data.subject,
        body: parsed.data.body,
        scheduledAt: parsed.data.scheduledAt,
        userId: userId,
        status: "SCHEDULED",
      },
    });

    emailId = email.id;

    // Then create the corresponding delayed BullMQ job.
    queuedJob = await scheduleEmail({
      emailId: email.id,
      senderId: userId,
      recipient: email.recipient,
      subject: email.subject,
      body: email.body,
      scheduledAt: email.scheduledAt.toISOString(),
    });

    // Persist the queue job ID.
    const updatedEmail = await prisma.email.update({
      where: { id: email.id },
      data: { jobId: String(queuedJob.id) },
    });

    return res.status(201).json({
      success: true,
      message: "Email scheduled successfully",
      data: updatedEmail,
    });
  } catch (error) {
    console.error("Schedule email error:", error);

    // Compensate if queue creation or database update fails.
    if (emailId) {
      try {
        if (queuedJob) {
          await queuedJob.remove();
        }

        await prisma.email.deleteMany({
          where: {
            id: emailId,
            status: "SCHEDULED",
          },
        });
      } catch (cleanupError) {
        console.error("Email scheduling cleanup failed:", cleanupError);
      }
    }

    return res.status(500).json({
      success: false,
      message: "Could not schedule email",
    });
  }
});

// GET /api/emails/search?q=test&status=SENT
router.get("/search", async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const q = String(req.query.q || "");
    const status = req.query.status
      ? String(req.query.status).toUpperCase()
      : undefined;

    const allowedStatuses = ["SCHEDULED", "PROCESSING", "SENT", "FAILED"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email status",
      });
    }

    const results = await searchEmails(userId, q, status);

    return res.status(200).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    console.error("Email search error:", error);

    return res.status(500).json({
      success: false,
      message: "Email search failed",
    });
  }
});

// GET /api/emails
router.get("/", async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const emails = await prisma.email.findMany({
      where: {
        userId: userId,
      },
      orderBy: {
        scheduledAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      count: emails.length,
      data: emails,
    });
  } catch (error) {
    console.error("Fetch emails error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not fetch emails",
    });
  }
});

export default router;
