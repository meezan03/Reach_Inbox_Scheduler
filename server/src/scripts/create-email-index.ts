import "dotenv/config";
import { elasticsearch } from "../config/elasticsearch";

async function createEmailIndex() {
  try {
    const indexName = "reachinbox_emails";

    const exists = await elasticsearch.indices.exists({
      index: indexName,
    });

    if (exists) {
      console.log(`Index "${indexName}" already exists.`);
      return;
    }

    await elasticsearch.indices.create({
      index: indexName,
      mappings: {
        properties: {
          emailId: { type: "keyword" },
          userId: { type: "keyword" },
          recipient: { type: "keyword" },
          subject: {
            type: "text",
            fields: {
              keyword: { type: "keyword" },
            },
          },
          body: { type: "text" },
          status: { type: "keyword" },
          scheduledAt: { type: "date" },
          sentAt: { type: "date" },
        },
      },
    });

    console.log(`Index "${indexName}" created successfully!`);
  } catch (error) {
    console.error("Index creation failed:", error);
  } finally {
    await elasticsearch.close();
  }
}

createEmailIndex();
