import { Router } from "express";
import { prisma } from "../config/prisma";
import { redisHealthClient } from "../config/redis";

const router = Router();

router.get("/", async (_req, res) => {
  const timestamp = new Date().toISOString();

  const checks = {
    database: {
      status: "unknown",
    },
    redis: {
      status: "unknown",
    },
  };

  // Check PostgreSQL.
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database.status = "connected";
  } catch (error) {
    checks.database.status = "disconnected";
    console.error("PostgreSQL health check failed:", error);
  }

  // Check Redis.
  try {
    if (redisHealthClient.status === "wait") {
      await redisHealthClient.connect();
    }

    const result = await redisHealthClient.ping();

    if (result === "PONG") {
      checks.redis.status = "connected";
    } else {
      checks.redis.status = "disconnected";
    }
  } catch (error) {
    checks.redis.status = "disconnected";
    console.error("Redis health check failed:", error);
  }

  const isHealthy =
    checks.database.status === "connected" &&
    checks.redis.status === "connected";

  return res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    status: isHealthy ? "healthy" : "unhealthy",
    message: "ReachInbox Scheduler API health check",
    services: checks,
    timestamp,
  });
});

export default router;
