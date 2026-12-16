import { env } from "./env";
import Redis from "ioredis";

export const redisConnection = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,
  ...(env.REDIS_TLS ? { tls: {} } : {}),
  maxRetriesPerRequest: null as null,
};

// Dedicated Redis client for health checks.
export const redisHealthClient = new Redis({
  ...redisConnection,
  maxRetriesPerRequest: 1,
  lazyConnect: true,
  connectTimeout: 5000,
  enableOfflineQueue: false,
});
