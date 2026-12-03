import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";
import { createPortal } from "react-dom";
import type { PopoverPlacement } from "./popoverPlacement";

/**
 * The panel half of usePopover: a portal into document.body with
 * `position: fixed` at the computed placement. Nothing in the page's
 * overflow chain can clip it.
 */
export function Popover({
  place,
  panelRef,
  children,
  className = "",
  style,
  role,
  ariaLabel,
  onKeyDown,
  onMouseLeave,
  id,
}: {
  place: PopoverPlacement | null;
  panelRef?: Ref<HTMLDivElement>;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  role?: string;
  ariaLabel?: string;
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
  onMouseLeave?: () => void;
  id?: string;
}) {
  if (!place) return null;
  return createPortal(
    <div
      ref={panelRef}
      id={id}
      role={role}
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      onMouseLeave={onMouseLeave}
      className={`fixed z-50 overflow-y-auto ${className}`}
      style={{ ...style, ...place }}
    >
      {children}
    </div>,
    document.body,
  );
}

/**
 * Arrow-key movement among a panel's focusable items: ArrowUp/ArrowDown move
 * one, Home/End jump to the ends. Returns true when it handled the key.
 */
export function moveFocus(panel: HTMLElement | null, key: string, selector = "button:not(:disabled)"): boolean {
  if (!panel || !["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return false;
  const items = [...panel.querySelectorAll<HTMLElement>(selector)];
  if (items.length === 0) return false;
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    key === "Home" ? 0
    : key === "End" ? items.length - 1
    : key === "ArrowDown" ? (at + 1) % items.length
    : (at - 1 + items.length) % items.length;
  items[next]!.focus();
  return true;
}
