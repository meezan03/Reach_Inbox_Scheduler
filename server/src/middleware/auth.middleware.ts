import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";

import { env } from "../config/env";
import { prisma } from "../config/prisma";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export async function authenticateUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required.",
      });
    }

    if (!env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "JWT authentication is not configured.",
      });
    }

    const token = authorization.slice(7);

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    if (typeof decoded.sub !== "string" || !decoded.sub) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    req.userId = user.id;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
  }
}
