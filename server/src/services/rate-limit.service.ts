import Redis from "ioredis";
import { env } from "../config/env";

const redis = new Redis({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,
  ...(env.REDIS_TLS ? { tls: {} } : {}),
  maxRetriesPerRequest: null,
});

const RATE_LIMIT_SCRIPT = `
local globalKey = KEYS[1]
local senderKey = KEYS[2]

local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local globalLimit = tonumber(ARGV[3])
local senderLimit = tonumber(ARGV[4])
local jobId = ARGV[5]

-- Remove entries outside the rolling one-hour window.
redis.call("ZREMRANGEBYSCORE", globalKey, 0, now - window)
redis.call("ZREMRANGEBYSCORE", senderKey, 0, now - window)

-- Avoid counting the same job more than once.
local globalExists = redis.call("ZSCORE", globalKey, jobId)
local senderExists = redis.call("ZSCORE", senderKey, jobId)

if globalExists or senderExists then
  redis.call("ZADD", globalKey, "NX", now, jobId)
  redis.call("ZADD", senderKey, "NX", now, jobId)
  return {1, 0}
end

local globalCount = redis.call("ZCARD", globalKey)
local senderCount = redis.call("ZCARD", senderKey)

-- If a limit is reached, calculate when the oldest entry expires.
if globalCount >= globalLimit or senderCount >= senderLimit then
  local retryAfter = 0

  if globalCount >= globalLimit then
    local oldest = redis.call("ZRANGE", globalKey, 0, 0, "WITHSCORES")
    if oldest[2] then
      retryAfter = math.max(retryAfter, tonumber(oldest[2]) + window - now)
    end
  end

  if senderCount >= senderLimit then
    local oldest = redis.call("ZRANGE", senderKey, 0, 0, "WITHSCORES")
    if oldest[2] then
      retryAfter = math.max(retryAfter, tonumber(oldest[2]) + window - now)
    end
  end

  return {0, math.max(retryAfter, 1000)}
end

-- Reserve this job in both rolling windows.
redis.call("ZADD", globalKey, now, jobId)
redis.call("ZADD", senderKey, now, jobId)

-- Keep Redis keys from living forever.
redis.call("PEXPIRE", globalKey, window + 60000)
redis.call("PEXPIRE", senderKey, window + 60000)

return {1, 0}
`;
export async function checkEmailRateLimit(
  senderId: string,
  jobId: string,
): Promise<{ allowed: boolean; retryAfterMs: number }> {
  console.log("========== RATE LIMIT DEBUG ==========");
  console.log("Sender ID:", senderId);
  console.log("Job ID:", jobId);
  console.log("Global limit:", env.GLOBAL_HOURLY_LIMIT);
  console.log("Sender limit:", env.SENDER_HOURLY_LIMIT);
  console.log("Window:", env.HOURLY_WINDOW_MS);

  const result = (await redis.eval(
    RATE_LIMIT_SCRIPT,
    2,
    "reachinbox:rate-limit:global",
    `reachinbox:rate-limit:sender:${senderId}`,
    Date.now().toString(),
    env.HOURLY_WINDOW_MS.toString(),
    env.GLOBAL_HOURLY_LIMIT.toString(),
    env.SENDER_HOURLY_LIMIT.toString(),
    jobId,
  )) as [number, number];

  console.log("Redis rate-limit result:", result);
  console.log("======================================");

  return {
    allowed: Number(result[0]) === 1,
    retryAfterMs: Number(result[1]),
  };
}

export async function closeRateLimitConnection() {
  await redis.quit();
}


const SLACK_NOTIFICATION_TTL_SECONDS = 60 * 60;

// Atomically claim one Slack notification per email job.
export async function claimSlackNotification(
  emailId: string,
): Promise<boolean> {
  const result = await redis.set(
    `reachinbox:slack-notification:rate-limit:${emailId}`,
    "sent",
    "EX",
    SLACK_NOTIFICATION_TTL_SECONDS,
    "NX",
  );

  return result === "OK";
}

// Release the claim if Slack delivery fails.
export async function releaseSlackNotification(
  emailId: string,
): Promise<void> {
  await redis.del(
    `reachinbox:slack-notification:rate-limit:${emailId}`,
  );
}

