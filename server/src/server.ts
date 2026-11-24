import app from "./app";
import { env } from "./config/env";
import { emailWorker } from "./workers/email.worker";
import { emailQueue } from "./queues/email.queue";

const server = app.listen(env.PORT, () => {
  console.log(
    `ReachInbox server running on http://localhost:${env.PORT}`
  );
});

const shutdown = async (signal: string) => {
  console.log(`\n${signal} received. Shutting down...`);

  server.close(async () => {
    await emailWorker.close();
    await emailQueue.close();

    console.log("HTTP server closed.");
    console.log("Email worker and queue closed.");

    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
