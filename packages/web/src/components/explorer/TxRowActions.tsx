/**
 * Inline action group rendered next to a transaction hash anywhere in the
 * explorer. Three primary icons + an overflow popover for less common
 * actions. Stops propagation so clicking an action doesn't also trigger
 * the row's default click (which usually navigates to the tx detail).
 */

import { useEffect, type Ref } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "@iconify/react";
import { copyToClipboard } from "../../lib/clipboard";
import { scanPath, toolPath } from "../../lib/scanRoutes";
import { useActiveChainId } from "../../lib/activeChain";
import { Tooltip } from "../primitives/Tooltip";
import { usePopover } from "../primitives/usePopover";
import { Popover, moveFocus } from "../primitives/Popover";
import type { PopoverPlacement } from "../primitives/popoverPlacement";

interface Props {
  /** Transaction hash to act on. */
  hash: string;
  /** Optional contract address the tx interacted with — enables Storage. */
  contractAddress?: string | null;
  /** Compact mode for tight rows: shrinks padding. Default false. */
  compact?: boolean;
}

export default function TxRowActions({
  hash,
  contractAddress,
  compact = false,
}: Props) {
  // The menu renders through a portal, so the table's scroll area and card
  // cannot clip it, and it opens upward on the last rows.
  const menu = usePopover<HTMLButtonElement>({ align: "right", wantHeight: 3 * 34 + 8, wantWidth: 200 });
  const navigate = useNavigate();
  const chainId = useActiveChainId();

  const handle = (e: React.MouseEvent, fn: () => void) => {
    e.stopPropagation();
    e.preventDefault();
    fn();
  };

  /**
   * Navigate within the SPA. We can't use <Link> here because the
   * component is reused inside table cells whose clicks would
   * conflict with the link. Use react-router's `navigate()` directly
   * so we stay in the SPA (no full reload, no cache discard).
   */
  const goto = (href: string): void => {
    if (href.startsWith("/")) {
      navigate(href);
    } else {
      window.location.href = href;
    }
  };

  return (
    <div
      className="inline-flex items-center gap-tight"
      onClick={(e) => e.stopPropagation()}
    >
      <ActionIcon
        title="Debug this transaction"
        icon="heroicons:bug-ant"
        compact={compact}
        onClick={(e) => handle(e, () => goto(toolPath(chainId, `/debugger/${hash}/calltree`)))}
      />
      <ActionIcon
        title="Simulate a fork from this transaction"
        icon="heroicons:arrows-right-left"
        compact={compact}
        onClick={(e) =>
          handle(e, () => goto(toolPath(chainId, `/fork?fromTx=${hash}`)))
        }
      />
      <ActionIcon
        title="More actions"
        icon="heroicons:ellipsis-horizontal"
        compact={compact}
        buttonRef={menu.triggerRef}
        expanded={menu.open}
        onClick={(e) => handle(e, menu.toggle)}
      />

      <ActionMenu
        hash={hash}
        contractAddress={contractAddress}
        place={menu.place}
        panelRef={menu.panelRef}
        onClose={() => menu.close()}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                             */
/* ------------------------------------------------------------------ */

function ActionIcon({
  title,
  icon,
  compact,
  onClick,
  buttonRef,
  expanded,
}: {
  title: string;
  icon: string;
  compact: boolean;
  onClick: (e: React.MouseEvent) => void;
  buttonRef?: Ref<HTMLButtonElement>;
  /** Set on a button that opens a menu. */
  expanded?: boolean;
}) {
  return (
    // An open menu hides the tooltip, so the two never overlap.
    <Tooltip label={expanded ? "" : title}>
      <button
        ref={buttonRef}
        aria-haspopup={expanded === undefined ? undefined : "menu"}
        aria-expanded={expanded}
        onClick={onClick}
        aria-label={title}
        className="flex items-center justify-center transition-colors hover:opacity-100"
        style={{
          width: compact ? 22 : 26,
          height: compact ? 22 : 26,
          color: "var(--color-text-muted)",
          backgroundColor: "transparent",
          opacity: 0.7,
        }}
      >
        <Icon icon={icon} className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} />
      </button>
    </Tooltip>
  );
}

function ActionMenu({
  hash,
  contractAddress,
  place,
  panelRef,
  onClose,
}: {
  hash: string;
  contractAddress?: string | null;
  place: PopoverPlacement | null;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const chainId = useActiveChainId();
  const goto = (href: string): void => {
    if (href.startsWith("/")) {
      navigate(href);
    } else {
      window.location.href = href;
    }
  };

  // Move focus to the first item when the menu opens.
  const open = place !== null;
  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
  }, [open, panelRef]);

  const items: Array<{
    label: string;
    icon: string;
    onClick: () => void;
    enabled: boolean;
  }> = [
    {
      label: "Copy tx hash",
      icon: "heroicons:clipboard-document",
      enabled: true,
      onClick: () => {
        void copyToClipboard(hash);
        onClose();
      },
    },
    {
      label: "View in Explorer",
      icon: "heroicons:magnifying-glass",
      enabled: true,
      onClick: () => {
        goto(scanPath("tx", hash, chainId));
        onClose();
      },
    },
    {
      label: "View contract storage",
      icon: "heroicons:rectangle-stack",
      enabled: Boolean(contractAddress),
      onClick: () => {
        if (contractAddress) goto(toolPath(chainId, `/storage?address=${contractAddress}`));
        onClose();
      },
    },
  ];

  return (
    <Popover
      place={place}
      panelRef={panelRef}
      role="menu"
      ariaLabel="More actions"
      className="card"
      style={{ backgroundColor: "var(--color-bg-card)", minWidth: 200 }}
      onKeyDown={(e) => {
        if (moveFocus(panelRef.current, e.key)) e.preventDefault();
      }}
    >
      <ul>
        {items.map((it) => (
          <li key={it.label}>
            <button
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation();
                if (it.enabled) it.onClick();
              }}
              disabled={!it.enabled}
              className="w-full flex items-center gap-inline px-3 py-2 text-xs text-left transition-colors"
              style={{
                color: it.enabled
                  ? "var(--color-text-primary)"
                  : "var(--color-text-muted)",
                cursor: it.enabled ? "pointer" : "not-allowed",
                opacity: it.enabled ? 1 : 0.5,
                backgroundColor: "transparent",
              }}
            >
              <Icon icon={it.icon} className="w-3.5 h-3.5 shrink-0" />
              {it.label}
              {!it.enabled && (
                <span
                  className="ml-auto text-[10px] uppercase tracking-wider theme-text-muted"
                >
                  n/a
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Popover>
  );
}

