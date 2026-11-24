import Redis from "ioredis";

const redis = new Redis({
  host: "127.0.0.1",
  port: 6379,
});

async function inspectRedis() {
  try {
    const ping = await redis.ping();

    console.log("Redis status:", ping);

    const keys = await redis.keys("bull:email-queue:*");

    console.log("BullMQ keys:");

    console.log(keys);

    for (const key of keys) {
      console.log(
        key,
        "=>",
        await redis.type(key)
      );
    }
  } catch (error) {
    console.error("Redis inspection failed:", error);
  } finally {
    await redis.quit();
  }
}

inspectRedis();
