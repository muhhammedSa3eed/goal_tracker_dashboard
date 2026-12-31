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

  // The adapter sends and reads timestamps without their UTC offset, so the
  // session must run in UTC or `timestamptz` values are stored shifted by the
  // PostgreSQL server's own timezone.
  const adapter = new PrismaPg({
    connectionString,
    options: "-c timezone=UTC",
  });

  // Keep Prisma's own query/error logger off: its output includes SQL, file
  // paths, and connection context. Errors are handled in src/lib/errors.ts.
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.__contentHubPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__contentHubPrisma = prisma;
}
