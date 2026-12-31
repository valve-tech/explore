/**
 * A link to the same transaction, address, or block on this chain's Otterscan
 * site, opened in a new tab. Renders nothing when the active chain has no
 * Otterscan site.
 */

import { Icon } from "@iconify/react";
import { useActiveChainId } from "../../lib/activeChain";
import { otterscanUrl, type OtterscanKind } from "../../lib/otterscan";

export function OtterscanLink({ kind, value }: { kind: OtterscanKind; value: string }) {
  const chainId = useActiveChainId();
  const href = otterscanUrl(chainId, kind, value);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open in Otterscan (new tab)"
      className="inline-flex items-center gap-tight text-xs px-3 py-1.5 transition-colors theme-tertiary-bg theme-text-secondary"
      style={{ boxShadow: "inset 0 0 0 1px var(--color-border-muted)" }}
    >
      <Icon icon="heroicons:arrow-top-right-on-square" className="w-3.5 h-3.5" />
      Open in Otterscan
    </a>
  );
}
