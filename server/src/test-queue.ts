import { emailQueue, scheduleEmail } from "./queues/email.queue";
import { emailWorker } from "./workers/email.worker";

async function testQueue() {
  try {
    const scheduledAt = new Date(
      Date.now() + 5000
    ).toISOString();

    const job = await scheduleEmail({
      emailId: "test-email-001",
      senderId: "2face698-e0d4-444e-bbc3-6a594e961b46",
      recipient: "test@example.com",
      subject: "ReachInbox BullMQ Test",
      body: "Testing our first delayed email job.",
      scheduledAt,
    });

    console.log("Email scheduled successfully!");
    console.log("Job ID:", job.id);
    console.log("Scheduled at:", scheduledAt);
    console.log("Waiting for worker...");

    // Allow the worker time to process the job.
    await new Promise((resolve) => setTimeout(resolve, 10000));
  } catch (error) {
    console.error("Queue test failed:", error);
  } finally {
    await emailWorker.close();
    await emailQueue.close();
  }
}

testQueue();
