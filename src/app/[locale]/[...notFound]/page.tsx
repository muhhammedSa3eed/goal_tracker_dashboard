import { notFound } from "next/navigation";

/**
 * Any unknown path under a locale (`/ar/...`, `/en/...`) lands here so the
 * localized `not-found.tsx` renders inside the dashboard shell with a 404
 * status. Matched static routes always take priority over this catch-all.
 */

// A 404 answers immediately; skip instant-navigation validation for this
// fallback so throwing `notFound()` is reported as the 404 it is.
export const instant = false;

export default function CatchAllNotFound(): never {
  notFound();
}
