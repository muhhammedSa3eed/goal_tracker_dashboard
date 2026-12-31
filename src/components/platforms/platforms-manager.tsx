"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CameraIcon,
  CirclePlayIcon,
  ExternalLinkIcon,
  InfoIcon,
  Music2Icon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ConnectionControls } from "@/components/platforms/connection-controls";
import { CountsDialog } from "@/components/platforms/counts-dialog";
import {
  createSocialAccountAction,
  deleteSocialAccountAction,
  setSocialAccountActiveAction,
  updateSocialAccountAction,
} from "@/server/actions/social-accounts";
import type { ActionResult } from "@/lib/errors";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { SYNCED_COUNTS } from "@/lib/platform-metrics";
import { PLATFORM_SLUGS, type PlatformSlug } from "@/server/validators/social-account";

export type SerializedAccount = {
  id: string;
  displayName: string;
  handle: string;
  url: string;
  connectionStatus: string;
  isActive: boolean;
  /** Category of the last sync failure, or null. */
  lastSyncError: string | null;
  lastSyncedLabel: string | null;
  /** Null when no automatic sync is coming. */
  nextSyncLabel: string | null;
  /** The latest sync attempts, newest first. */
  syncs: {
    id: string;
    isSuccess: boolean;
    trigger: "CONNECT" | "MANUAL" | "SCHEDULED";
    reason: string | null;
    atLabel: string;
  }[];
  followers: number | null;
  /** Latest count and the date it was recorded. */
  followersLabel: string | null;
  /** Hand-entered counts, newest first. */
  entries: {
    id: string;
    views: number | null;
    label: string;
    recordedLabel: string;
  }[];
};

export type SerializedPlatform = {
  id: string;
  slug: PlatformSlug;
  name: string;
  /** API connection: available, waiting for setup, or not offered. */
  connection: "ready" | "setup" | "manual";
  accounts: SerializedAccount[];
};

type PlatformsManagerProps = {
  locale: Locale;
  platforms: SerializedPlatform[];
  /** When rendered on a dedicated platform page, hide the multi-platform grid details. */
  detailMode?: boolean;
};

type FormValues = { displayName: string; handle: string; url: string };
type FormState = {
  open: boolean;
  platformSlug: PlatformSlug;
  account: SerializedAccount | null;
};
type FieldErrors = Partial<Record<keyof FormValues | "platformSlug", string>>;

const PLATFORM_ICONS: Record<PlatformSlug, LucideIcon> = {
  youtube: CirclePlayIcon,
  instagram: CameraIcon,
  tiktok: Music2Icon,
};

const EMPTY_VALUES: FormValues = { displayName: "", handle: "", url: "" };

function localizeActionError(
  result: Extract<ActionResult<unknown>, { ok: false }>,
  t: ReturnType<typeof getDictionary>
): string {
  if (result.error.code === "CONFLICT") {
    return result.error.message === "DUPLICATE_HANDLE"
      ? t.platforms.duplicateHandle
      : result.error.message === "DUPLICATE_URL"
        ? t.platforms.duplicateUrl
        : t.platforms.formError;
  }
  if (result.error.code === "VALIDATION_ERROR") {
    return t.platforms.formError;
  }
  return t.platforms.formError;
}

function fieldErrorFromValidation(
  fields: Record<string, string[]> | undefined
): FieldErrors {
  if (!fields) return {};
  const out: FieldErrors = {};
  for (const key of ["displayName", "handle", "url", "platformSlug"] as const) {
    if (fields[key]?.length) out[key] = fields[key][0];
  }
  return out;
}

function StatusBadge({
  status,
  isActive,
  labels,
  pausedLabel,
}: {
  status: string;
  isActive: boolean;
  labels: { manual: string; disconnected: string; connected: string; error: string };
  pausedLabel: string;
}) {
  const variant =
    status === "CONNECTED"
      ? "default"
      : status === "ERROR"
        ? "destructive"
        : "secondary";
  const label =
    status === "MANUAL"
      ? labels.manual
      : status === "CONNECTED"
        ? labels.connected
        : status === "ERROR"
          ? labels.error
          : labels.disconnected;

  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge variant={variant}>
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-current opacity-80"
        />
        {label}
      </Badge>
      {!isActive ? <Badge variant="outline">{pausedLabel}</Badge> : null}
    </span>
  );
}

export function PlatformsManager({
  locale,
  platforms,
  detailMode = false,
}: PlatformsManagerProps) {
  const t = getDictionary(locale);
  const p = t.platforms;
  const router = useRouter();

  const [form, setForm] = React.useState<FormState>({
    open: false,
    platformSlug: PLATFORM_SLUGS[0],
    account: null,
  });
  const [values, setValues] = React.useState<FormValues>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, startSaving] = React.useTransition();

  const [deleteTarget, setDeleteTarget] = React.useState<SerializedAccount | null>(
    null
  );
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [isDeleting, startDeleting] = React.useTransition();

  const [countsTargetId, setCountsTargetId] = React.useState<string | null>(null);
  // Looked up by id so the open dialog follows refreshed data.
  const countsTarget = platforms
    .flatMap(({ slug, accounts }) =>
      accounts.map((account) => ({ slug, account }))
    )
    .find(({ account }) => account.id === countsTargetId);

  const [pendingStatusId, setPendingStatusId] = React.useState<string | null>(null);
  const [statusError, setStatusError] = React.useState<string | null>(null);
  const [isTogglingStatus, startTogglingStatus] = React.useTransition();

  function openCreate(platformSlug: PlatformSlug) {
    setValues(EMPTY_VALUES);
    setFieldErrors({});
    setFormError(null);
    setForm({ open: true, platformSlug, account: null });
  }

  function openEdit(platformSlug: PlatformSlug, account: SerializedAccount) {
    setValues({
      displayName: account.displayName,
      handle: account.handle,
      url: account.url,
    });
    setFieldErrors({});
    setFormError(null);
    setForm({ open: true, platformSlug, account });
  }

  function closeForm() {
    if (isSaving) return;
    setForm((current) => ({ ...current, open: false }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startSaving(async () => {
      const result = form.account
        ? await updateSocialAccountAction({ id: form.account.id, ...values })
        : await createSocialAccountAction({
            platformSlug: form.platformSlug,
            ...values,
          });

      if (result.ok) {
        setForm((current) => ({ ...current, open: false }));
        router.refresh();
        return;
      }

      setFormError(localizeActionError(result, t));
      setFieldErrors(fieldErrorFromValidation(result.error.fields));
    });
  }

  function handleDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);

    startDeleting(async () => {
      const result = await deleteSocialAccountAction({ id: deleteTarget.id });
      if (result.ok) {
        setDeleteTarget(null);
        router.refresh();
        return;
      }
      setDeleteError(p.deleteError);
    });
  }

  function handleToggleStatus(account: SerializedAccount) {
    setStatusError(null);
    setPendingStatusId(account.id);

    startTogglingStatus(async () => {
      const result = await setSocialAccountActiveAction({
        id: account.id,
        isActive: !account.isActive,
      });
      setPendingStatusId(null);
      if (result.ok) {
        router.refresh();
        return;
      }
      setStatusError(p.statusUpdateError);
    });
  }

  const backHref = `/${locale}/platforms`;
  const BackIcon = locale === "ar" ? ArrowRightIcon : ArrowLeftIcon;

  return (
    <div className="flex flex-col gap-5">
      <Alert>
        <InfoIcon />
        <AlertTitle className="text-sm font-medium">{p.helperTitle}</AlertTitle>
        <AlertDescription className="text-xs text-muted-foreground">
          {p.helperNote}
        </AlertDescription>
      </Alert>

      {detailMode ? (
        <Link
          href={backHref}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <BackIcon className="size-4 rtl:rotate-180" />
          {p.backToPlatforms}
        </Link>
      ) : null}

      {statusError ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{statusError}</AlertDescription>
        </Alert>
      ) : null}

      <div
        className={
          detailMode ? "grid gap-5" : "grid gap-5 lg:grid-cols-3"
        }
      >
        {platforms.map((platform) => {
          const PlatformIcon = PLATFORM_ICONS[platform.slug];
          const count = platform.accounts.length;
          const countLabel = `${count} ${
            count === 1 ? p.accountCountOne : p.accountsCount
          }`;

          return (
            <Card key={platform.id} className="min-w-0">
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                      <PlatformIcon className="size-5" />
                    </span>
                    <CardTitle className="truncate">{platform.name}</CardTitle>
                    <Badge variant="outline">{countLabel}</Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!detailMode ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        nativeButton={false}
                        render={<Link href={`${backHref}/${platform.slug}`} />}
                      >
                        {p.viewPlatform}
                        <BackIcon className="size-3.5 rtl:rotate-180" />
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      onClick={() => openCreate(platform.slug)}
                    >
                      <PlusIcon />
                      {p.addAccount}
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                {count === 0 ? (
                  <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-8 text-center">
                    <p className="text-sm font-medium text-foreground">
                      {p.noAccounts}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p.noAccountsHint}
                    </p>
                  </div>
                ) : (
                  <ul className="flex flex-col divide-y rounded-lg border">
                    {platform.accounts.map((account) => (
                      <li
                        key={account.id}
                        className={`flex flex-col gap-2.5 px-3.5 py-3 ${
                          // Side by side only where the card is full width.
                          detailMode
                            ? "sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                            : ""
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium">
                              {account.displayName}
                            </span>
                            <span className="font-mono text-xs text-muted-foreground">
                              @{account.handle}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <a
                              href={account.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-full items-center gap-1 truncate underline-offset-2 hover:text-foreground hover:underline"
                            >
                              <span className="truncate">{account.url}</span>
                              <ExternalLinkIcon className="size-3 shrink-0" />
                            </a>
                            <span className="text-foreground">
                              {p.audienceNames[platform.slug]}:{" "}
                              {account.followersLabel ?? p.noFollowers}
                            </span>
                            <span>
                              {p.lastSync}:{" "}
                              {account.lastSyncedLabel ?? p.neverSynced}
                            </span>
                            {account.nextSyncLabel ? (
                              <span>
                                {t.connections.nextSync}: {account.nextSyncLabel}
                              </span>
                            ) : null}
                          </div>
                          {platform.connection === "manual" ? (
                            <p className="mt-2 text-xs leading-5 text-muted-foreground">
                              {t.connections.manualOnly}
                            </p>
                          ) : (
                            <div className="mt-2">
                              <ConnectionControls
                                account={account}
                                isReady={platform.connection === "ready"}
                                locale={locale}
                                c={t.connections}
                                cancelLabel={p.cancel}
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            status={account.connectionStatus}
                            isActive={account.isActive}
                            pausedLabel={p.paused}
                            labels={{
                              manual: p.statusManual,
                              disconnected: p.statusDisconnected,
                              connected: p.statusConnected,
                              error: p.statusError,
                            }}
                          />
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={p.updateCounts}
                              title={p.updateCounts}
                              onClick={() => setCountsTargetId(account.id)}
                            >
                              <UsersIcon />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={p.editAccount}
                              title={p.editAccount}
                              onClick={() => openEdit(platform.slug, account)}
                            >
                              <PencilIcon />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={
                                account.isActive
                                  ? p.pauseTracking
                                  : p.resumeTracking
                              }
                              title={
                                account.isActive
                                  ? p.pauseTracking
                                  : p.resumeTracking
                              }
                              disabled={
                                pendingStatusId === account.id && isTogglingStatus
                              }
                              onClick={() => handleToggleStatus(account)}
                            >
                              {account.isActive ? <PauseIcon /> : <PlayIcon />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={p.deleteAccount}
                              title={p.deleteAccount}
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(account);
                              }}
                            >
                              <Trash2Icon />
                            </Button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {countsTarget ? (
        <CountsDialog
          key={countsTarget.account.id}
          account={countsTarget.account}
          audienceName={p.audienceNames[countsTarget.slug]}
          syncedCounts={
            countsTarget.account.connectionStatus === "CONNECTED"
              ? SYNCED_COUNTS[countsTarget.slug]
              : []
          }
          p={p}
          onClose={() => setCountsTargetId(null)}
        />
      ) : null}

      <Dialog
        open={form.open}
        onOpenChange={(open) => {
          if (!open) closeForm();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {form.account ? p.editAccount : p.addAccount}
            </DialogTitle>
            <DialogDescription>
              {p.addForPlatform.replace(
                "{platform}",
                p.names[form.platformSlug]
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {!form.account ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="account-platform" className="text-xs font-medium">
                  {p.platform}
                </label>
                <select
                  id="account-platform"
                  value={form.platformSlug}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      platformSlug: event.target.value as PlatformSlug,
                    }))
                  }
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                >
                  {PLATFORM_SLUGS.map((slug) => (
                    <option key={slug} value={slug}>
                      {p.names[slug]}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="account-display-name"
                className="text-xs font-medium"
              >
                {p.displayName}
              </label>
              <Input
                id="account-display-name"
                value={values.displayName}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    displayName: event.target.value,
                  }))
                }
                placeholder={p.displayNamePlaceholder}
                aria-invalid={Boolean(fieldErrors.displayName)}
                maxLength={80}
                required
              />
              {fieldErrors.displayName ? (
                <p className="text-xs text-destructive">
                  {fieldErrors.displayName}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="account-handle" className="text-xs font-medium">
                {p.handle}
              </label>
              <Input
                id="account-handle"
                value={values.handle}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    handle: event.target.value,
                  }))
                }
                placeholder={p.handlePlaceholder}
                aria-invalid={Boolean(fieldErrors.handle)}
                maxLength={60}
                required
              />
              {fieldErrors.handle ? (
                <p className="text-xs text-destructive">{fieldErrors.handle}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="account-url" className="text-xs font-medium">
                {p.profileUrl}
              </label>
              <Input
                id="account-url"
                type="url"
                value={values.url}
                onChange={(event) =>
                  setValues((current) => ({ ...current, url: event.target.value }))
                }
                placeholder={p.profileUrlPlaceholder}
                aria-invalid={Boolean(fieldErrors.url)}
                maxLength={300}
                required
              />
              {fieldErrors.url ? (
                <p className="text-xs text-destructive">{fieldErrors.url}</p>
              ) : null}
            </div>

            {formError ? (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeForm}
                disabled={isSaving}
              >
                {p.cancel}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? p.saving : p.save}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{p.deleteTitle}</DialogTitle>
            <DialogDescription>
              {p.deleteDescription}{" "}
              {deleteTarget ? (
                <span className="font-medium text-foreground">
                  {deleteTarget.displayName} (@{deleteTarget.handle})
                </span>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              {p.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? p.deleting : p.confirmDelete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
