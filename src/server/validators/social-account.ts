import { z } from "zod";

export const PLATFORM_SLUGS = ["youtube", "instagram", "tiktok"] as const;
export type PlatformSlug = (typeof PLATFORM_SLUGS)[number];

export const platformSlugSchema = z.enum(PLATFORM_SLUGS);

/** Handles are case-insensitive and may be entered with a leading `@`. */
export function normalizeHandle(handle: string): string {
  return handle.trim().normalize("NFC").replace(/^@+/, "").toLowerCase();
}

/** Compare profile URLs ignoring trailing slashes and host/path casing. */
export function normalizeProfileUrl(url: string): string {
  const parsed = new URL(url.trim());
  const path = parsed.pathname.replace(/\/+$/, "").toLowerCase();
  return `${parsed.protocol}//${parsed.host.toLowerCase()}${path}${parsed.search.toLowerCase()}`;
}

export const socialAccountInputSchema = z.object({
  platformSlug: platformSlugSchema,
  displayName: z.string().trim().min(1, "Display name is required").max(80),
  handle: z
    .string()
    .trim()
    .transform(normalizeHandle)
    .pipe(
      z
        .string()
        .min(1, "Handle is required")
        .max(60)
        .regex(
          // YouTube handles can use letters of many languages, such as Arabic.
          /^[\p{L}\p{M}\p{N}._·-]+$/u,
          "Handle may contain letters, numbers, dot, underscore, and dash"
        )
    ),
  url: z
    .string()
    .trim()
    .min(1, "Profile URL is required")
    .max(300)
    .refine((value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    }, "Enter a valid http(s) URL"),
});

export const socialAccountUpdateSchema = socialAccountInputSchema
  .omit({ platformSlug: true })
  .extend({ id: z.string().trim().min(1).max(128) });

export const socialAccountDeleteSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

export const socialAccountActiveSchema = z.object({
  id: z.string().trim().min(1).max(128),
  isActive: z.boolean(),
});

export type SocialAccountInput = z.infer<typeof socialAccountInputSchema>;
export type SocialAccountUpdate = z.infer<typeof socialAccountUpdateSchema>;
export type SocialAccountActive = z.infer<typeof socialAccountActiveSchema>;

/** Largest value of the PostgreSQL `integer` columns. */
const MAX_COUNT = 2_147_483_647;

/** A whole number, or null when the field is left blank. */
const optionalCountSchema = z.preprocess((value) => {
  if (value === undefined) return null;
  if (typeof value !== "string") return value;
  return value.trim() === "" ? null : Number(value);
}, z.number().int().min(0).max(MAX_COUNT).nullable());

export const countsInputSchema = z
  .object({
    accountId: z.string().min(1).max(128),
    followers: optionalCountSchema,
    views: optionalCountSchema,
  })
  .refine((data) => data.followers !== null || data.views !== null, {
    message: "Enter at least one count.",
  });

export const connectionInputSchema = z.object({
  id: z.string().min(1).max(128),
});

export const manualEntryDeleteSchema = z.object({
  id: z.string().min(1).max(128),
});
