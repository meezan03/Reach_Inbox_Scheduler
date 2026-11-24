
import { env } from "./env";

export const redisConnection = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,

  // Required by BullMQ for reliable worker connections
  maxRetriesPerRequest: null as null,
};
