"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CircleAlertIcon,
  EyeIcon,
  EyeOffIcon,
  LoaderCircleIcon,
  LogInIcon,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { authClient } from "@/lib/auth-client";

type LoginErrorMessage = "invalidCredentials" | "tooManyAttempts" | "genericError";

/**
 * Email + password sign-in form backed by Better Auth. Public sign-up is
 * disabled on the server, so this form can only open an existing account.
 */
export function LoginForm({
  locale,
  labels,
}: {
  locale: Locale;
  labels: Dictionary["login"];
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<LoginErrorMessage | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setIsPending(true);
    setError(null);
    try {
      const { error: signInError } = await authClient.signIn.email({
        email: email.trim(),
        password,
        rememberMe: true,
      });

      if (signInError) {
        if (signInError.status === 429) {
          setError("tooManyAttempts");
        } else if (signInError.status === 401) {
          setError("invalidCredentials");
        } else {
          setError("genericError");
        }
        setIsPending(false);
        return;
      }

      // The session cookie is set; re-run the proxy and open the overview.
      router.replace(`/${locale}`);
      router.refresh();
    } catch {
      setError("genericError");
      setIsPending(false);
    }
  }

  const hasInvalidCredentials = error === "invalidCredentials";

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4"
      aria-busy={isPending}
    >
      {error ? (
        <Alert id="login-error" variant="destructive" className="bg-destructive/5">
          <CircleAlertIcon aria-hidden="true" />
          <AlertDescription className="text-destructive">
            {labels[error]}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="login-email" className="text-sm font-medium">
          {labels.emailLabel}
        </label>
        <Input
          id="login-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          dir="ltr"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={labels.emailPlaceholder}
          disabled={isPending}
          aria-invalid={hasInvalidCredentials || undefined}
          aria-describedby={error ? "login-error" : undefined}
          className="h-10 bg-background px-3 text-start text-sm dark:bg-input/40"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="login-password" className="text-sm font-medium">
          {labels.passwordLabel}
        </label>
        <div className="relative">
          <Input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            // Inherit the page direction so the placeholder aligns with the
            // eye toggle (which sits at the inline end) in both RTL and LTR.
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={labels.passwordPlaceholder}
            disabled={isPending}
            aria-invalid={hasInvalidCredentials || undefined}
            aria-describedby={error ? "login-error" : undefined}
            className="h-10 bg-background px-3 pe-11 text-start text-sm dark:bg-input/40"
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? labels.hidePassword : labels.showPassword}
            aria-pressed={showPassword}
            title={showPassword ? labels.hidePassword : labels.showPassword}
            disabled={isPending}
            className="absolute inset-y-0 end-1 my-auto flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
          >
            {showPassword ? (
              <EyeOffIcon className="size-4" aria-hidden="true" />
            ) : (
              <EyeIcon className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <Button type="submit" disabled={isPending} className="mt-1 h-10 w-full">
        {isPending ? (
          <LoaderCircleIcon
            data-icon="inline-start"
            className="animate-spin"
            aria-hidden="true"
          />
        ) : (
          <LogInIcon
            data-icon="inline-start"
            className="rtl:-scale-x-100"
            aria-hidden="true"
          />
        )}
        {isPending ? labels.submitting : labels.submit}
      </Button>
    </form>
  );
}
