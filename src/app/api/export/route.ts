import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { calendarDateInTimezone } from "@/lib/goal-tracking";
import {
  EXPORT_DATASETS,
  exportCsv,
  exportJson,
} from "@/server/services/export";
import { getAppTimezone } from "@/server/services/settings";

/**
 * Download the owner's data: `?format=json`, or `?format=csv&dataset=goals`. The
 * proxy skips `/api`, so the session is checked here.
 */
export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new NextResponse(null, { status: 401 });

  const params = request.nextUrl.searchParams;
  const format = params.get("format");
  const dataset = EXPORT_DATASETS.find((name) => name === params.get("dataset"));
  if (format !== "json" && !(format === "csv" && dataset)) {
    return new NextResponse(null, { status: 400 });
  }

  try {
    const today = calendarDateInTimezone(new Date(), await getAppTimezone())
      .toISOString()
      .slice(0, 10);
    const body =
      format === "csv" && dataset ? await exportCsv(dataset) : await exportJson();
    const name = format === "csv" ? `content-hub-${dataset}` : "content-hub";
    return new NextResponse(body, {
      headers: {
        "Content-Type":
          format === "csv"
            ? "text/csv; charset=utf-8"
            : "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}-${today}.${format}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(
      "[Export]",
      error instanceof Error ? error.name : "Unknown error"
    );
    return new NextResponse(null, { status: 500 });
  }
}
