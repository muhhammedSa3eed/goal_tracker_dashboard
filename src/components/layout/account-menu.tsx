"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOutIcon, UserRoundIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { authClient } from "@/lib/auth-client";

/**
 * Header account menu: shows who is signed in and offers the only auth action
 * there is — signing out.
 */
export function AccountMenu({
  locale,
  labels,
}: {
  locale: Locale;
  labels: Dictionary["account"];
}) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Reserve the trigger's footprint while the session is being fetched so the
  // header does not jump when it resolves.
  if (isPending) {
    return <span aria-hidden="true" className="block size-7" />;
  }

  if (!session) {
    return null;
  }

  const user = session.user;
  const displayName = user.name?.trim() || user.email;

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await authClient.signOut();
    } catch {
      // Navigation below re-runs the proxy, which re-checks the session.
    }
    router.replace(`/${locale}/login`);
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={labels.label}
            title={user.email}
            className="gap-1.5 px-1.5"
          />
        }
      >
        <span className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UserRoundIcon className="size-3" aria-hidden="true" />
        </span>
        <span className="hidden max-w-28 truncate sm:inline">{displayName}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <div className="flex flex-col gap-0.5 px-1.5 py-1.5">
          <span className="truncate text-sm font-medium">{displayName}</span>
          <span
            dir="ltr"
            className="truncate text-start text-xs text-muted-foreground"
          >
            {user.email}
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={isSigningOut}
          onClick={handleSignOut}
          className="gap-2"
        >
          <LogOutIcon aria-hidden="true" />
          {isSigningOut ? labels.signingOut : labels.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
