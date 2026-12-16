import { useEffect, useState } from "react";

/** How often the address page reads its live sections again. About 1.5 blocks on PulseChain. */
export const ADDRESS_POLL_MS = 15_000;

/** How often the address page reads token balances again. */
export const TOKEN_POLL_MS = 60_000;

/**
 * A counter that goes up every `ms` while the tab is visible. Put it in an
 * effect's dependencies to repeat that effect. A hidden tab does not poll, and
 * the tab polls at once when it shows again.
 */
export function usePollTick(ms: number): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => {
      if (document.visibilityState === "visible") setTick((t) => t + 1);
    };
    const id = setInterval(bump, ms);
    document.addEventListener("visibilitychange", bump);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", bump);
    };
  }, [ms]);
  return tick;
}
