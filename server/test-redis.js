const Redis = require("ioredis");

const redis = new Redis({
  host: "127.0.0.1",
  port: 6379,
});

async function testRedis() {
  try {
    const response = await redis.ping();

    console.log("Redis connection successful!");
    console.log("Redis response:", response);

    await redis.set("reachinbox:test", "Hello Redis");

    const value = await redis.get("reachinbox:test");

    console.log("Stored value:", value);
  } catch (error) {
    console.error("Redis connection failed:", error.message);
  } finally {
    await redis.quit();
  }
}

testRedis();
