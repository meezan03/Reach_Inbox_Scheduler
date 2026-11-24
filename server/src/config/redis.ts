import { env } from "./env";

export const redisConnection = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,
  ...(env.REDIS_TLS ? { tls: {} } : {}),
  maxRetriesPerRequest: null as null,
};
