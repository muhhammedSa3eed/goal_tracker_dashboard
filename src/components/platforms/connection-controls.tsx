"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { HistoryIcon, LinkIcon, RefreshCwIcon, UnlinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SyncHistoryDialog } from "@/components/platforms/sync-history-dialog";
import type { SerializedAccount } from "@/components/platforms/platforms-manager";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import {
  disconnectAccountAction,
  startConnectionAction,
  syncAccountAction,
} from "@/server/actions/connections";

/** Connect, sync, and disconnect one account of a platform with an API. */
export function ConnectionControls({
  account,
  isReady,
  locale,
  c,
  cancelLabel,
}: {
  account: SerializedAccount;
  /** Whether the platform's credentials are set up on the server. */
  isReady: boolean;
  locale: Locale;
  c: Dictionary["connections"];
  cancelLabel: string;
}) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();
  const isConnected = account.connectionStatus === "CONNECTED";
  const needsReconnect = account.connectionStatus === "ERROR";
  const messages: Record<string, string> = c.results;
  const describe = (code: string) => messages[code] ?? c.results.UNEXPECTED;

  function handleConnect() {
    setError(null);
    startTransition(async () => {
      const result = await startConnectionAction({ id: account.id }, locale);
      if (result.ok) window.location.assign(result.data.url);
      else setError(describe(result.error.message));
    });
  }

  function handleSync() {
    setError(null);
    startTransition(async () => {
      const result = await syncAccountAction({ id: account.id });
      if (!result.ok) setError(describe(result.error.message));
      router.refresh();
    });
  }

  function handleDisconnect() {
    setError(null);
    startTransition(async () => {
      const result = await disconnectAccountAction({ id: account.id });
      setIsConfirming(false);
      if (!result.ok) setError(c.results.UNEXPECTED);
      router.refresh();
    });
  }

  // A stored failure stays visible after reloading, until a sync succeeds.
  const shownError =
    error ??
    (needsReconnect
      ? c.results.RECONNECT
      : isConnected && account.lastSyncError
        ? describe(account.lastSyncError)
        : null);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {isConnected ? (
          <Button
            size="sm"
            variant="outline"
            onClick={handleSync}
            disabled={isPending || !account.isActive}
          >
            <RefreshCwIcon />
            {isPending ? c.syncing : c.syncNow}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={handleConnect}
            disabled={isPending || !isReady}
          >
            <LinkIcon />
            {needsReconnect ? c.reconnect : c.connect}
          </Button>
        )}
        {isConnected || needsReconnect ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsConfirming(true)}
            disabled={isPending}
          >
            <UnlinkIcon />
            {c.disconnect}
          </Button>
        ) : null}
        {account.syncs.length > 0 ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsHistoryOpen(true)}
          >
            <HistoryIcon />
            {c.history}
          </Button>
        ) : null}
      </div>
      {!isReady && !isConnected ? (
        <p className="text-xs leading-5 text-muted-foreground">{c.setupNeeded}</p>
      ) : null}
      {shownError ? (
        <p role="alert" className="text-xs leading-5 text-destructive">
          {shownError}
        </p>
      ) : null}

      {isHistoryOpen ? (
        <SyncHistoryDialog
          account={account}
          c={c}
          onClose={() => setIsHistoryOpen(false)}
        />
      ) : null}

      <Dialog
        open={isConfirming}
        onOpenChange={(open) => !isPending && setIsConfirming(open)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{c.disconnectTitle}</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">
                {account.displayName}
              </span>
              {" — "}
              {c.disconnectNote}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsConfirming(false)}
              disabled={isPending}
            >
              {cancelLabel}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDisconnect}
              disabled={isPending}
            >
              {c.disconnect}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
