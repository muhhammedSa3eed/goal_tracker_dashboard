import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Returns false during server rendering and the hydration pass, then true.
 * Use it to render client-only values (stored theme, locale-dependent DOM
 * state) without hydration mismatches.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}
