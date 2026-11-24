import "dotenv/config";
import { elasticsearch } from "../config/elasticsearch";

async function testConnection() {
  try {
    const response = await elasticsearch.info();

    console.log("Elasticsearch connected successfully!");
    console.log("Cluster information:", response);
  } catch (error) {
    console.error("Elasticsearch connection failed:", error);
  } finally {
    await elasticsearch.close();
  }
}

testConnection();
