-- Phase 09: encrypted platform tokens, one linked account per external id, and
-- goals that follow the saved follower counts.
CREATE TABLE "PlatformConnection" (
    "id" TEXT NOT NULL,
    "socialAccountId" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT,
    "accessTokenIssuedAt" TIMESTAMPTZ(3) NOT NULL,
    "accessTokenExpiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PlatformConnection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlatformConnection_socialAccountId_key" ON "PlatformConnection"("socialAccountId");

ALTER TABLE "PlatformConnection" ADD CONSTRAINT "PlatformConnection_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "SocialAccount_platformId_externalAccountId_key" ON "SocialAccount"("platformId", "externalAccountId");

ALTER TABLE "Goal" ADD COLUMN "autoUpdate" BOOLEAN NOT NULL DEFAULT false;
