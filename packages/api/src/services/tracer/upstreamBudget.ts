import { traceUpstreamPerMinute } from "../../config/traceUpstream.js";

/** The message a caller returns when the budget is spent. */
export const UPSTREAM_BUSY_MSG =
  "The trace service is busy, try again shortly.";

const WINDOW_MS = 60_000;

/** A fixed-window counter for uncached upstream debug calls. */
export interface UpstreamBudget {
  /** Spend one call. Returns false when the window is already full. */
  take(): boolean;
  /** Whole seconds until the current window ends, 0 when none is open. */
  retryAfterSeconds(): number;
}

/**
 * Build a budget that allows `limitPerMinute` calls in each 60s window. A limit
 * of 0 or less allows every call. The clock is a parameter so tests can move it.
 *
 * @param limitPerMinute - Calls allowed in one window.
 * @param now - Returns the current time in milliseconds.
 * @returns A budget whose `take` spends one call.
 */
export function createUpstreamBudget(
  limitPerMinute: number,
  now: () => number = Date.now,
): UpstreamBudget {
  let windowStart = now();
  let spent = 0;
  return {
    take() {
      if (limitPerMinute <= 0) return true;
      const current = now();
      if (current - windowStart >= WINDOW_MS) {
        windowStart = current;
        spent = 0;
      }
      if (spent >= limitPerMinute) return false;
      spent += 1;
      return true;
    },
    retryAfterSeconds() {
      if (limitPerMinute <= 0) return 0;
      const remainingMs = windowStart + WINDOW_MS - now();
      return Math.max(0, Math.ceil(remainingMs / 1000));
    },
  };
}

/** The process-wide budget every tracer caller spends from. */
export const traceUpstreamBudget = createUpstreamBudget(traceUpstreamPerMinute);
