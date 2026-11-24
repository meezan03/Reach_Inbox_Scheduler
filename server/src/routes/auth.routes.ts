import { Router, Request, Response } from "express";
import { OAuth2Client } from "google-auth-library";
import jwt, { SignOptions } from "jsonwebtoken";

import { prisma } from "../config/prisma";
import { env } from "../config/env";

const router = Router();

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

// POST /api/auth/google
router.post("/google", async (req: Request, res: Response) => {
  try {
    const { credential } = req.body as {
      credential?: string;
    };

    if (!credential) {
      return res.status(400).json({
        success: false,
        message: "Google credential is required",
      });
    }

    if (!env.GOOGLE_CLIENT_ID || !env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Google authentication is not configured",
      });
    }

    // Verify Google credential
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.email || payload.email_verified !== true) {
      return res.status(401).json({
        success: false,
        message: "Invalid Google account",
      });
    }

    // Find existing user or create a new one
    const user = await prisma.user.upsert({
      where: {
        email: payload.email,
      },
      update: {
        name: payload.name || payload.email,
        avatar: payload.picture || null,
      },
      create: {
        email: payload.email,
        name: payload.name || payload.email,
        avatar: payload.picture || null,
      },
    });

    // Generate JWT
    const token = jwt.sign({ sub: user.id }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    });

    return res.status(200).json({
      success: true,
      message: "Google login successful",
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
        },
      },
    });
  } catch (error) {
    console.error("Google authentication error:", error);

    return res.status(401).json({
      success: false,
      message: "Google authentication failed",
    });
  }
});

export default router;
