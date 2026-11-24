
import "dotenv/config";
import { prisma } from "../config/prisma";
import { indexEmail } from "../services/elasticsearch.service";
import { elasticsearch } from "../config/elasticsearch";

async function syncEmails() {
  try {
    const emails = await prisma.email.findMany();

    for (const email of emails) {
      await indexEmail(email);
    }

    console.log(`${emails.length} emails indexed successfully!`);
  } catch (error) {
    console.error("Email indexing failed:", error);
  } finally {
    await prisma.$disconnect();
    await elasticsearch.close();
  }
}

syncEmails();
