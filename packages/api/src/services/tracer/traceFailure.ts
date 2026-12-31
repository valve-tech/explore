import type { CallTraceResult } from "./types.js";

/**
 * The HTTP status for a trace that returned no call tree. A spent budget is
 * busy, so it is a 503 the caller can retry. A node that has debug turned on
 * but failed is a 500. A node with no debug namespace is a 503.
 *
 * @param result - The trace result with `trace` set to null.
 * @returns 503 or 500.
 */
export function traceFailureStatus(result: CallTraceResult): 500 | 503 {
  if (result.busy) return 503;
  if (result.debugAvailable) return 500;
  return 503;
}
