import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { env } from "./env";

if (!env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

let dbHost = "INVALID_DATABASE_URL";

try {
  dbHost = new URL(env.DATABASE_URL).hostname;
} catch {
  console.error("DATABASE_URL is not a valid URL");
}

console.log("DATABASE DIAGNOSTIC:", {
  host: dbHost,
  protocol: env.DATABASE_URL.split(":")[0],
  hasDatabaseUrl: Boolean(env.DATABASE_URL),
});

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
});

export const prisma = new PrismaClient({
  adapter,
});
