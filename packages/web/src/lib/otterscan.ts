import { chainById } from "./chains";

/** The entity kinds Explore links to on an Otterscan site. Each name is also its path segment. */
export type OtterscanKind = "tx" | "address" | "block";

/**
 * The Otterscan page for one entity on one chain, or undefined when the chain
 * has no Otterscan site. The path is `/<kind>/<value>`, so a block takes its
 * decimal number, not a hash.
 */
export function otterscanUrl(chainId: number, kind: OtterscanKind, value: string): string | undefined {
  const base = chainById(chainId)?.otterscanBaseUrl;
  if (!base) return undefined;
  return `${base}/${kind}/${encodeURIComponent(value)}`;
}
