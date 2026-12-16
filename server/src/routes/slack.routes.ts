import { Router, Request, Response } from "express";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

import { env } from "../config/env";
import { prisma } from "../config/prisma";
import {
  authenticateUser,
  AuthenticatedRequest,
} from "../middleware/auth.middleware";

import {
  exchangeSlackCode,
  saveSlackConnection,
  sendSlackTestNotification,
  sendSlackRateLimitNotification,
} from "../services/slack.service";

const router = Router();
const STATE_MAX_AGE_MS = 10 * 60 * 1000;

function frontendRedirect(status: "connected" | "error") {
  const baseUrl = env.CLIENT_URL.replace(/\/+$/, "");
  return `${baseUrl}/?slack=${status}`;
}

function createSignedState(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      purpose: "slack-connect",
      userId,
      issuedAt: Date.now(),
      nonce: randomBytes(16).toString("hex"),
    }),
  ).toString("base64url");

  const signature = createHmac("sha256", env.SLACK_CLIENT_SECRET)
    .update(payload)
    .digest("hex");

  return `${payload}.${signature}`;
}

function verifySignedState(state: string): { userId: string } {
  const [payload, signature] = state.split(".");
  if (!payload || !signature) throw new Error("Invalid OAuth state");

  const expectedSignature = createHmac("sha256", env.SLACK_CLIENT_SECRET)
    .update(payload)
    .digest("hex");

  const actualBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");

  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    throw new Error("Invalid OAuth state signature");
  }

  const data = JSON.parse(
    Buffer.from(payload, "base64url").toString("utf8"),
  ) as {
    purpose: string;
    userId: string;
    issuedAt: number;
    nonce: string;
  };

  const age = Date.now() - data.issuedAt;

  if (
    data.purpose !== "slack-connect" ||
    typeof data.userId !== "string" ||
    !data.userId ||
    typeof data.nonce !== "string" ||
    !Number.isFinite(data.issuedAt) ||
    age < 0 ||
    age > STATE_MAX_AGE_MS
  ) {
    throw new Error("OAuth state has expired or is invalid");
  }

  return { userId: data.userId };
}

// GET /api/slack/connect
router.get(
  "/connect",
  authenticateUser,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as AuthenticatedRequest).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      if (!env.SLACK_CLIENT_ID || !env.SLACK_CLIENT_SECRET) {
        return res.status(500).json({
          success: false,
          message: "Slack OAuth credentials are not configured.",
        });
      }

      const state = createSignedState(userId);
      const authorizationUrl = new URL("https://slack.com/oauth/v2/authorize");

      authorizationUrl.searchParams.set("client_id", env.SLACK_CLIENT_ID);
      authorizationUrl.searchParams.set("scope", "chat:write");
      authorizationUrl.searchParams.set("redirect_uri", env.SLACK_REDIRECT_URI);
      authorizationUrl.searchParams.set("state", state);

      return res.status(200).json({
        success: true,
        authorizationUrl: authorizationUrl.toString(),
      });
    } catch (error) {
      console.error("Slack connect error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not start Slack connection.",
      });
    }
  },
);

// GET /api/slack/callback
router.get("/callback", async (req: Request, res: Response) => {
  try {
    if (req.query.error) {
      return res.redirect(frontendRedirect("error"));
    }

    const code = req.query.code;
    const state = req.query.state;

    if (typeof code !== "string" || typeof state !== "string") {
      return res.redirect(frontendRedirect("error"));
    }

    const { userId } = verifySignedState(state);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      return res.redirect(frontendRedirect("error"));
    }

    const connection = await exchangeSlackCode(code);
    await saveSlackConnection(user.id, connection);

    return res.redirect(frontendRedirect("connected"));
  } catch (error) {
    console.error("Slack OAuth callback error:", error);
    return res.redirect(frontendRedirect("error"));
  }
});

// GET /api/slack/status
router.get("/status", authenticateUser, async (req: Request, res: Response) => {
  try {
    const userId = (req as AuthenticatedRequest).userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const connection = await prisma.slackConnection.findUnique({
      where: { userId },
      select: {
        teamId: true,
        teamName: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      connected: Boolean(connection),
      data: connection,
    });
  } catch (error) {
    console.error("Slack status error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not fetch Slack connection status.",
    });
  }
});

// DELETE /api/slack/disconnect
router.delete(
  "/disconnect",
  authenticateUser,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as AuthenticatedRequest).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      await prisma.slackConnection.deleteMany({
        where: { userId },
      });

      return res.status(200).json({
        success: true,
        message: "Slack workspace disconnected.",
      });
    } catch (error) {
      console.error("Slack disconnect error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not disconnect Slack.",
      });
    }
  },
);

// POST /api/slack/test
router.post(
  "/test",
  authenticateUser,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as AuthenticatedRequest).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      const result = await sendSlackTestNotification(userId);

      return res.status(result.success ? 200 : 400).json(result);
    } catch (error) {
      console.error("Slack test route error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not test Slack notification.",
      });
    }
  },
);

// POST /api/slack/test-rate-limit
router.post(
  "/test-rate-limit",
  authenticateUser,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as AuthenticatedRequest).userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      const testEmailId = `slack-test-${Date.now()}`;

      const delivered = await sendSlackRateLimitNotification(
        userId,
        testEmailId,
        60000,
      );

      return res.status(delivered ? 200 : 400).json({
        success: delivered,
        message: delivered
          ? "Automatic rate-limit Slack notification test successful."
          : "Rate-limit Slack notification test failed.",
      });
    } catch (error) {
      console.error("Slack rate-limit test error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not test rate-limit Slack notification.",
      });
    }
  },
);

export default router;
