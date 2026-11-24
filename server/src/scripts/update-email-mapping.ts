import "dotenv/config";
import { elasticsearch } from "../config/elasticsearch";

async function updateEmailMapping() {
  try {
    await elasticsearch.indices.putMapping({
      index: "reachinbox_emails",
      properties: {
        recipientSearch: {
          type: "text",
        },
      },
    });

    console.log("Elasticsearch email mapping updated!");
  } catch (error) {
    console.error("Mapping update failed:", error);
  } finally {
    await elasticsearch.close();
  }
}

updateEmailMapping();
