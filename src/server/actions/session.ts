import { headers } from "next/headers";
import { auth } from "@/lib/auth";

/**
 * Server Actions are directly reachable over POST, so each one validates the
 * Better Auth session on the server in addition to the proxy's page guard.
 */
export async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
}
