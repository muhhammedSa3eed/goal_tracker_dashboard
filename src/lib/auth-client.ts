import { createAuthClient } from "better-auth/react";

/**
 * Browser-side Better Auth client. With no `baseURL`, requests go to the
 * current origin's `/api/auth/*` route handler, so the app works on any host
 * or port without extra configuration.
 */
export const authClient = createAuthClient();

export const { signIn, signOut, useSession } = authClient;
