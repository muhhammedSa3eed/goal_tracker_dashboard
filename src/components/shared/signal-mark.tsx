import { cn } from "@/lib/utils";

/**
 * Content Hub brand mark: four bars of a signal meter, with the last bar
 * carrying the amber "signal" accent.
 */
export function SignalMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <rect
        x="2.5"
        y="12"
        width="3.5"
        height="9"
        rx="1.2"
        fill="currentColor"
        opacity="0.45"
      />
      <rect
        x="7.8"
        y="8"
        width="3.5"
        height="13"
        rx="1.2"
        fill="currentColor"
        opacity="0.72"
      />
      <rect
        x="13.1"
        y="3.5"
        width="3.5"
        height="17.5"
        rx="1.2"
        fill="currentColor"
      />
      <rect
        x="18.4"
        y="10"
        width="3.5"
        height="11"
        rx="1.2"
        fill="var(--signal)"
      />
    </svg>
  );
}
