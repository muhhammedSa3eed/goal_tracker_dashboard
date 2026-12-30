import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  __contentHubPrisma?: PrismaClient;
};

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to .env.local.");
  }

  const adapter = new PrismaPg({ connectionString });

  // Keep Prisma's own query/error logger off: its output includes SQL, file
  // paths, and connection context. Errors are handled in src/lib/errors.ts.
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.__contentHubPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__contentHubPrisma = prisma;
}
