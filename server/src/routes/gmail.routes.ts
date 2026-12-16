import { Router, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";

import { prisma } from "../config/prisma";
import { env } from "../config/env";
import {
  authenticateUser,
  AuthenticatedRequest,
} from "../middleware/auth.middleware";

import {
  getGmailAuthorizationUrl,
  exchangeGmailAuthorizationCode,
  getAuthorizedGmailAddress,
} from "../services/gmail-oauth.service";

import { encryptRefreshToken } from "../services/gmail-token.service";

const router = Router();

// POST /api/gmail/connect
// Only an authenticated ReachInbox user can connect Gmail.
router.post("/connect", authenticateUser, (req: Request, res: Response) => {
  try {
    const userId = (req as AuthenticatedRequest).userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "JWT_SECRET is not configured.",
      });
    }

    const state = jwt.sign(
      {
        purpose: "gmail-connect",
        userId,
      },
      env.JWT_SECRET,
      { expiresIn: "10m" },
    );

    const authorizationUrl = getGmailAuthorizationUrl(state);

    return res.status(200).json({
      success: true,
      authorizationUrl,
      message: "Open the authorization URL to connect Gmail.",
    });
  } catch (error) {
    console.error("Gmail connect initialization failed:", error);

    return res.status(500).json({
      success: false,
      message: "Could not start Gmail authorization.",
    });
  }
});

// GET /api/gmail/callback
// Public route: Google redirects here after authorization.
// The signed state identifies the ReachInbox user.
router.get("/callback", async (req: Request, res: Response) => {
  try {
    const code = req.query.code;
    const state = req.query.state;

    if (typeof code !== "string" || typeof state !== "string") {
      return res
        .status(400)
        .send("Google authorization code or state is missing.");
    }

    if (!env.JWT_SECRET) {
      return res.status(500).send("Server authentication is not configured.");
    }

    const decoded = jwt.verify(state, env.JWT_SECRET) as JwtPayload;

    if (
      decoded.purpose !== "gmail-connect" ||
      typeof decoded.userId !== "string"
    ) {
      return res.status(401).send("Invalid Gmail authorization state.");
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true },
    });

    if (!user) {
      return res
        .status(401)
        .send("The ReachInbox user for this authorization no longer exists.");
    }

    const { oauth2Client, tokens } = await exchangeGmailAuthorizationCode(code);

    if (!tokens.refresh_token) {
      return res
        .status(400)
        .send(
          "Google did not return a refresh token. Please start the connection again and approve access.",
        );
    }

    const authorizedEmail = await getAuthorizedGmailAddress(oauth2Client);

    const grantedScopes = tokens.scope || "";

    if (!grantedScopes.includes("https://www.googleapis.com/auth/gmail.send")) {
      return res
        .status(403)
        .send(
          "Gmail sending permission was not granted. Please reconnect and approve the requested permission.",
        );
    }

    const encrypted = encryptRefreshToken(tokens.refresh_token);

    await prisma.gmailConnection.upsert({
      where: { userId: user.id },
      update: {
        email: authorizedEmail,
        ...encrypted,
        scopes: grantedScopes,
      },
      create: {
        userId: user.id,
        email: authorizedEmail,
        ...encrypted,
        scopes: grantedScopes,
      },
    });

    console.log(
      `Gmail account connected for ReachInbox user ${user.id}: ${authorizedEmail}`,
    );

    return res.status(200).send(`
      <!DOCTYPE html>
      <html>
        <head><title>Gmail Connected</title></head>
        <body style="font-family: Arial; padding: 40px;">
          <h2>Gmail connected successfully!</h2>
          <p>Authorized sender: ${authorizedEmail}</p>
          <p>You can close this page now.</p>
        </body>
      </html>
    `);
  } catch (error) {
    console.error(
      "Gmail OAuth callback failed:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return res
      .status(400)
      .send(
        "Gmail authorization failed. Check the server logs and try connecting again.",
      );
  }
});

// GET /api/gmail/status
// Returns only the Gmail connection belonging to the logged-in user.
router.get("/status", authenticateUser, async (req: Request, res: Response) => {
  try {
    const userId = (req as AuthenticatedRequest).userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const connection = await prisma.gmailConnection.findUnique({
      where: { userId },
      select: {
        email: true,
        scopes: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      connected: Boolean(connection),
      connection: connection
        ? {
            email: connection.email,
            scopes: connection.scopes,
            connectedAt: connection.createdAt,
          }
        : null,
    });
  } catch (error) {
    console.error("Gmail status check failed:", error);

    return res.status(500).json({
      success: false,
      message: "Could not check Gmail connection status.",
    });
  }
});

export default router;
