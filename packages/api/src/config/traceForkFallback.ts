/**
 * Whether trace routes may start an Anvil fork when the node refuses `debug_*`.
 *
 * Each fork is a Foundry process with no cap, so a public route must never
 * reach one. Production sets `TRACE_FORK_FALLBACK=off`; the default `on` keeps
 * local development and the owner's own routes working.
 */
export type TraceForkFallbackSetting = "on" | "off";

/**
 * Parse the raw `TRACE_FORK_FALLBACK` value. An unset or empty value means
 * `on`. Any other value than `on` or `off` throws, so a typo fails at startup
 * instead of leaving the fork open.
 *
 * @param raw - The environment variable value, or undefined when unset.
 * @returns The validated setting.
 * @throws Error when the value is neither `on` nor `off`.
 */
export const parseTraceForkFallback = (
  raw: string | undefined,
): TraceForkFallbackSetting => {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "" || value === "on") return "on";
  if (value === "off") return "off";
  throw new Error(
    `TRACE_FORK_FALLBACK must be "on" or "off", got "${raw}"`,
  );
};

/** The setting, read once when the API starts. */
export const traceForkFallback: TraceForkFallbackSetting =
  parseTraceForkFallback(process.env.TRACE_FORK_FALLBACK);
