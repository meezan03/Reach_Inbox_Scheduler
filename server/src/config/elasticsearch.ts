import "dotenv/config";
import { Client } from "@elastic/elasticsearch";

const node = process.env.ELASTICSEARCH_URL;
const apiKey = process.env.ELASTICSEARCH_API_KEY;

if (!node || !apiKey) {
  throw new Error("Elasticsearch URL or API key is missing from server/.env");
}

export const elasticsearch = new Client({
  node,
  auth: {
    apiKey,
  },
  serverMode: "serverless",
});
