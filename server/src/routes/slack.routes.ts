import { Router } from "express";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

import { env } from "../config/env";
import { prisma } from "../config/prisma";
import { getDevelopmentUser } from "../services/dev-user.service";
import {
  exchangeSlackCode,
  saveSlackConnection,
} from "../services/slack.service";

const router = Router();

const STATE_MAX_AGE_MS = 10 * 60 * 1000;

function createSignedState(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      issuedAt: Date.now(),
      nonce: randomBytes(16).toString("hex"),
    })
  ).toString("base64url");

  const signature = createHmac("sha256", env.SLACK_CLIENT_SECRET)
    .update(payload)
    .digest("hex");

  return `${payload}.${signature}`;
}

function verifySignedState(state: string): { userId: string } {
  const [payload, signature] = state.split(".");

  if (!payload || !signature) {
    throw new Error("Invalid OAuth state");
  }

  const expectedSignature = createHmac(
    "sha256",
    env.SLACK_CLIENT_SECRET
  )
    .update(payload)
    .digest("hex");

  const actualBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");

  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    throw new Error("OAuth state signature is invalid");
  }

  const data = JSON.parse(
    Buffer.from(payload, "base64url").toString("utf8")
  ) as {
    userId: string;
    issuedAt: number;
  };

  const age = Date.now() - data.issuedAt;

  if (
    !data.userId ||
    !Number.isFinite(data.issuedAt) ||
    age < 0 ||
    age > STATE_MAX_AGE_MS
  ) {
    throw new Error("OAuth state has expired or is invalid");
  }

  return { userId: data.userId };
}

// GET /api/slack/connect
router.get("/connect", async (_req, res) => {
  try {
    if (!env.SLACK_CLIENT_ID || !env.SLACK_CLIENT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Slack OAuth credentials are not configured.",
      });
    }

    const user = await getDevelopmentUser();
    const state = createSignedState(user.id);

    const authorizationUrl = new URL(
      "https://slack.com/oauth/v2/authorize"
    );

    authorizationUrl.searchParams.set("client_id", env.SLACK_CLIENT_ID);
    authorizationUrl.searchParams.set("scope", "chat:write");
    authorizationUrl.searchParams.set("redirect_uri", env.SLACK_REDIRECT_URI);
    authorizationUrl.searchParams.set("state", state);

    return res.redirect(authorizationUrl.toString());
  } catch (error) {
    console.error("Slack connect error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not start Slack authorization.",
    });
  }
});

// GET /api/slack/callback
router.get("/callback", async (req, res) => {
  try {
    if (typeof req.query.error === "string") {
      return res.status(400).json({
        success: false,
        message: `Slack authorization denied: ${req.query.error}`,
      });
    }

    const code =
      typeof req.query.code === "string" ? req.query.code : "";

    const state =
      typeof req.query.state === "string" ? req.query.state : "";

    if (!code || !state) {
      return res.status(400).json({
        success: false,
        message: "Missing Slack authorization code or state.",
      });
    }

    const { userId } = verifySignedState(state);
    const connection = await exchangeSlackCode(code);

    await saveSlackConnection(userId, connection);

    return res.status(200).json({
      success: true,
      message: "Slack workspace connected successfully!",
      data: {
        teamId: connection.teamId,
        teamName: connection.teamName,
      },
    });
  } catch (error) {
    console.error("Slack callback error:", error);

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Slack authorization failed.",
    });
  }
});

// GET /api/slack/status
router.get("/status", async (_req, res) => {
  try {
    const user = await getDevelopmentUser();

    const connection = await prisma.slackConnection.findUnique({
      where: { userId: user.id },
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

export default router;