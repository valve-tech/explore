/**
 * The Express `trust proxy` value, read once at startup.
 *
 * Production runs Cloudflare, then Caddy on the host, then the API on
 * 127.0.0.1. Without a trust setting, `req.ip` is the proxy's address, so every
 * visitor shares one rate-limit bucket. Set `TRUST_PROXY` to the number of
 * proxy hops, or to an Express trust list such as `loopback, uniquelocal`.
 * Unset means the API trusts no header. `true` is refused: it would let any
 * client choose its own address.
 */

/** The value Express accepts for `trust proxy`, excluding `true`. */
export type TrustProxyValue = number | string;

/**
 * Parse the raw `TRUST_PROXY` value. Unset or empty returns undefined, which
 * leaves Express's default. A whole number is a hop count. Anything else is a
 * trust list, kept as written.
 *
 * @param raw - The environment variable value, or undefined when unset.
 * @returns The value to pass to `app.set("trust proxy", ...)`, or undefined.
 * @throws Error when the value is `true`, or a list with an empty entry.
 */
export const parseTrustProxy = (raw: string | undefined): TrustProxyValue | undefined => {
  const text = (raw ?? "").trim();
  if (text === "") return undefined;
  if (/^\d+$/.test(text)) return Number(text);
  if (text.toLowerCase() === "true") {
    throw new Error('TRUST_PROXY must not be "true": name the hop count or trust list');
  }
  const entries = text.split(",").map((entry) => entry.trim());
  if (entries.some((entry) => entry === "")) {
    throw new Error(`TRUST_PROXY has an empty entry in "${raw}"`);
  }
  return entries.join(", ");
};

/** The setting, read once when the API starts. */
export const trustProxySetting: TrustProxyValue | undefined = parseTrustProxy(
  process.env.TRUST_PROXY,
);
