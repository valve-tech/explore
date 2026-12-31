/**
 * Per-IP cap for `GET /api/debug/tx/:hash/trace`, per 60s window.
 *
 * Every request counts, cached or not, because the cap sits in front of the
 * route. Each uncached hash makes one upstream `debug_traceTransaction`, so
 * this route needs a tighter cap than the general `/api` limit. Default 30.
 * Set `TRACE_RATE_LIMIT_PER_MINUTE=0` to disable.
 */

/**
 * Parse the raw `TRACE_RATE_LIMIT_PER_MINUTE` value. Unset or empty means 30.
 *
 * @param raw - The environment variable value, or undefined when unset.
 * @returns A whole number of requests per minute, 0 or more.
 * @throws Error when the value is not a whole number of 0 or more.
 */
export const parseTraceRateLimitPerMinute = (raw: string | undefined): number => {
  const text = (raw ?? "").trim();
  if (text === "") return 30;
  const value = Number(text);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(
      `TRACE_RATE_LIMIT_PER_MINUTE must be a whole number of 0 or more, got "${raw}"`,
    );
  }
  return value;
};

/** The per-minute cap, read once when the API starts. */
export const traceRateLimitPerMinute: number = parseTraceRateLimitPerMinute(
  process.env.TRACE_RATE_LIMIT_PER_MINUTE,
);
