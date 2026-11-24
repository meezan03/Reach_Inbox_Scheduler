import { prisma } from "../config/prisma";
import { env } from "../config/env";

export async function getDevelopmentUser() {
  return prisma.user.upsert({
    where: {
      email: env.DEV_USER_EMAIL,
    },
    update: {
      name: env.DEV_USER_NAME,
    },
    create: {
      email: env.DEV_USER_EMAIL,
      name: env.DEV_USER_NAME,
    },
  });
}
