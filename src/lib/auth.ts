import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { betterAuth } from "better-auth";

/**
 * Better Auth server instance.
 *
 * Login only: email + password is enabled, but public sign-up is disabled.
 * The single dashboard account is created from the command line with
 * `npm run auth:create-user` (see `scripts/create-user.mjs`).
 *
 * Storage: a local SQLite file (`data/auth.db` by default, git-ignored) keeps
 * users and sessions across restarts without requiring PostgreSQL before
 * Phase 03. Better Auth's built-in Kysely adapter uses the same schema, so
 * moving to PostgreSQL later is a change of the `database` option.
 */

function createAuth() {
  const dbPath =
    process.env.AUTH_DB_PATH ?? path.join(process.cwd(), "data", "auth.db");
  mkdirSync(path.dirname(dbPath), { recursive: true });

  const database = new Database(dbPath);
  database.pragma("journal_mode = WAL");

  return betterAuth({
    database,
    emailAndPassword: {
      enabled: true,
      // No self-service registration: accounts exist only via the CLI script.
      disableSignUp: true,
    },
    session: {
      // The proxy validates sessions on every request. Keep that check
      // read-only so page loads never write to the database.
      disableSessionRefresh: true,
    },
    telemetry: { enabled: false },
  });
}

const globalForAuth = globalThis as typeof globalThis & {
  __contentHubAuth?: ReturnType<typeof createAuth>;
};

export const auth: ReturnType<typeof createAuth> =
  globalForAuth.__contentHubAuth ?? createAuth();

// Reuse the instance across hot reloads in development so file handles and
// in-memory state are not recreated on every edit.
if (process.env.NODE_ENV !== "production") {
  globalForAuth.__contentHubAuth = auth;
}
