import { prisma } from "./config/prisma";

async function testDatabase() {
  try {
    console.log("Connecting to PostgreSQL...");

    const result = await prisma.$queryRaw`
      SELECT NOW() AS current_time
    `;

    console.log("PostgreSQL connection successful!");
    console.log("Database response:", result);
  } catch (error) {
    console.error("Database connection failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();
