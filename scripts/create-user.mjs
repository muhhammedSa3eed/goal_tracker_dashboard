/**
 * Create the dashboard login account (CLI only — public sign-up is disabled).
 *
 * Usage:
 *   npm run auth:create-user -- <email> <password> ["Display name"]
 *
 * Or set AUTH_ADMIN_EMAIL / AUTH_ADMIN_PASSWORD / AUTH_ADMIN_NAME in
 * `.env.local` and run `npm run auth:create-user`.
 *
 * The script also creates the auth tables in the SQLite database if they do
 * not exist yet. Uses the same env vars and DB path as `src/lib/auth.ts`.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";

const [emailArg, passwordArg, nameArg] = process.argv.slice(2);
const email = (emailArg ?? process.env.AUTH_ADMIN_EMAIL ?? "").trim();
const password = passwordArg ?? process.env.AUTH_ADMIN_PASSWORD ?? "";
const name = (nameArg ?? process.env.AUTH_ADMIN_NAME ?? "Dashboard Owner").trim();

if (!email || !password) {
  console.error(
    "Usage: npm run auth:create-user -- <email> <password> [\"Display name\"]\n" +
      "   or: set AUTH_ADMIN_EMAIL and AUTH_ADMIN_PASSWORD in .env.local"
  );
  process.exit(1);
}

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error(`"${email}" does not look like a valid email address.`);
  process.exit(1);
}

if (password.length < 8) {
  console.error("The password must be at least 8 characters long.");
  process.exit(1);
}

if (!process.env.BETTER_AUTH_SECRET) {
  console.error(
    "BETTER_AUTH_SECRET is missing. Copy .env.example to .env.local and set it first."
  );
  process.exit(1);
}

const dbPath =
  process.env.AUTH_DB_PATH ?? path.join(process.cwd(), "data", "auth.db");
mkdirSync(path.dirname(dbPath), { recursive: true });

const database = new Database(dbPath);
database.pragma("journal_mode = WAL");

// Separate instance with sign-up enabled just for this one-off CLI call; the
// app's instance (`src/lib/auth.ts`) keeps `disableSignUp: true`.
const auth = betterAuth({
  database,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  emailAndPassword: { enabled: true },
  telemetry: { enabled: false },
});

try {
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();

  const result = await auth.api.signUpEmail({
    body: { email, password, name },
  });

  console.log(`Login account ready: ${result.user.email} (${result.user.id})`);
  console.log(`Database: ${dbPath}`);
  console.log("Sign in at /ar/login or /en/login.");
} catch (error) {
  const message =
    error && typeof error === "object" && "body" in error && error.body
      ? error.body.message ?? error.body.code
      : error instanceof Error
        ? error.message
        : String(error);
  if (/already exists/i.test(String(message))) {
    console.error(`An account with the email ${email} already exists.`);
  } else {
    console.error(`Could not create the account: ${message ?? "unknown error"}`);
  }
  process.exitCode = 1;
} finally {
  database.close();
}
