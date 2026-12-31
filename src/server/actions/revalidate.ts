import { revalidatePath } from "next/cache";
import { locales } from "@/i18n/config";
import { PLATFORM_SLUGS } from "@/server/validators/social-account";

/**
 * Refresh every page that shows accounts, counts, or goals. Paths are listed
 * one by one: revalidating the whole `[locale]` layout makes Next.js rebuild
 * the `[slug]` fallback page, which cannot be prerendered.
 */
export function revalidateDashboard() {
  for (const locale of locales) {
    for (const path of ["", "/platforms", "/goals", "/analytics", "/settings"]) {
      revalidatePath(`/${locale}${path}`);
    }
    for (const slug of PLATFORM_SLUGS) {
      revalidatePath(`/${locale}/platforms/${slug}`);
    }
  }
}
