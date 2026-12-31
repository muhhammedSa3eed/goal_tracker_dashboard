import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { auth } from "@/lib/auth";
import { isConnectable } from "@/lib/platform-metrics";
import { revalidateDashboard } from "@/server/actions/revalidate";
import { getAppOrigin } from "@/server/integrations";
import { OAUTH_COOKIE, openFlow, sameState } from "@/server/security/oauth-flow";
import { completeConnection } from "@/server/services/connections";

/**
 * Where Google and Instagram return after signing in. The proxy skips `/api`,
 * so the session is checked here. Only fixed internal pages are redirected to.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/connect/[platform]/callback">
) {
  const { platform } = await params;
  if (!isConnectable(platform)) return new NextResponse(null, { status: 404 });

  const flow = openFlow(request.cookies.get(OAUTH_COOKIE)?.value);
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale =
    flow?.locale ?? (saved && isLocale(saved) ? saved : defaultLocale);
  const redirect = (path: string, query: Record<string, string> = {}) => {
    const url = new URL(path, getAppOrigin() ?? request.nextUrl.origin);
    url.search = new URLSearchParams(query).toString();
    const response = NextResponse.redirect(url, 303);
    // Single use, whatever the result.
    response.cookies.set(OAUTH_COOKIE, "", { path: "/api/connect", maxAge: 0 });
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    return response;
  };

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return redirect(`/${locale}/login`);

  const page = `/${locale}/platforms/${platform}`;
  const query = request.nextUrl.searchParams;
  if (
    !flow ||
    flow.platform !== platform ||
    !sameState(flow.state, query.get("state"))
  ) {
    return redirect(page, { connect: "EXPIRED" });
  }
  if (query.get("error")) {
    return redirect(page, {
      connect: query.get("error") === "access_denied" ? "DENIED" : "UNEXPECTED",
    });
  }
  const code = query.get("code");
  if (!code) return redirect(page, { connect: "UNEXPECTED" });

  const { outcome, foundHandle } = await completeConnection(
    platform,
    flow.accountId,
    code
  );
  if (outcome === "connected") revalidateDashboard();
  return redirect(page, {
    connect: outcome,
    ...(foundHandle ? { found: foundHandle } : {}),
  });
}
