import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { createFormatters } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

/** Whether automatic sync is really happening, not just switched on. */
export function SyncStatus({
  locale,
  isEnabled,
  isWorkerRunning,
  intervalMinutes,
}: {
  locale: Locale;
  isEnabled: boolean;
  isWorkerRunning: boolean;
  intervalMinutes: number;
}) {
  const c = getDictionary(locale).connections;
  const isRunning = isEnabled && isWorkerRunning;
  return (
    <Alert>
      {isRunning ? <RefreshCwIcon /> : <TriangleAlertIcon />}
      <AlertDescription>
        {!isEnabled ? (
          c.autoSyncOff
        ) : isWorkerRunning ? (
          c.autoSyncRunning.replace(
            "{interval}",
            createFormatters(locale).hours(intervalMinutes / 60)
          )
        ) : (
          <>
            {c.autoSyncStopped}{" "}
            <code dir="ltr" className="font-mono text-foreground">
              npm run worker
            </code>
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
