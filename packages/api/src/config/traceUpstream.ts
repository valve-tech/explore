/**
 * The process-wide cap on uncached upstream `debug_*` calls, per 60s window.
 *
 * Several public routes reach the debug node: the call tree, the opcode
 * stream, opcode detail, and internal transactions on `/api/tx/:hash`. A
 * per-IP cap does not bound them together, and client addresses can be
 * spoofed without `TRUST_PROXY`. This cap bounds the total. Default 120.
 * Set `TRACE_UPSTREAM_PER_MINUTE=0` to disable it.
 */

/**
 * Parse the raw `TRACE_UPSTREAM_PER_MINUTE` value. Unset or empty means 120.
 *
 * @param raw - The environment variable value, or undefined when unset.
 * @returns A whole number of calls per minute, 0 or more.
 * @throws Error when the value is not a whole number of 0 or more.
 */
export const parseTraceUpstreamPerMinute = (raw: string | undefined): number => {
  const text = (raw ?? "").trim();
  if (text === "") return 120;
  const value = Number(text);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(
      `TRACE_UPSTREAM_PER_MINUTE must be a whole number of 0 or more, got "${raw}"`,
    );
  }
  return value;
};

/** The per-minute budget, read once when the API starts. */
export const traceUpstreamPerMinute: number = parseTraceUpstreamPerMinute(
  process.env.TRACE_UPSTREAM_PER_MINUTE,
);
