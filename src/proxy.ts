import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { auth } from "@/lib/auth";

/**
 * Every page lives under a locale segment (`/ar/...` or `/en/...`).
 *
 * 1. Requests without a locale segment are redirected to the last locale the
 *    user picked (cookie) or to Arabic, the default.
 * 2. Every localized page requires a valid Better Auth session. The session
 *    cookie is validated against the database on each request (not just its
 *    presence), so a missing, expired, or revoked session lands on the login
 *    page. Signed-in users who open the login page are sent to the overview.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1];

  if (!firstSegment || !isLocale(firstSegment)) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale =
      cookieLocale && isLocale(cookieLocale) ? cookieLocale : defaultLocale;

    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const locale = firstSegment;
  const isLoginRoute =
    pathname === `/${locale}/login` || pathname === `/${locale}/login/`;

  const session = await auth.api.getSession({ headers: request.headers });

  if (!session && !isLoginRoute) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/login`;
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (session && isLoginRoute) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}`;
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Skip API routes (Better Auth handler), Next internals, and files with
  // extensions (favicon, images…).
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
