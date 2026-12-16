import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Side = "top" | "bottom";

/**
 * Themed hover/focus tooltip — the one label-on-hover primitive for every
 * feature, replacing native `title=` so the UI never mixes browser-default and
 * styled tooltips.
 *
 * Visibility is React state (not CSS `:hover`) so it also responds to keyboard
 * focus — the trigger should be focusable (button/link). The bubble is rendered
 * through a portal with `position: fixed`, anchored to the trigger's rect, so it
 * never clips inside `overflow` containers (tables, scroll areas, cards). The
 * wrapper is `inline-flex`; pass `className` (e.g. "grow") to fit flex layouts.
 *
 * The bubble is as wide as its label, up to 20rem, and wraps past that. It
 * moves sideways to stay in the viewport, and flips to the other side of the
 * trigger when the requested side has no room.
 */

/** Keep this many pixels between the bubble and the viewport edge. */
const EDGE = 4;

/** Space between the trigger and the bubble. */
const GAP = 7;

/**
 * Where the bubble goes: centred on the trigger, above or below it.
 * The bubble's own transform does the centring, so its width never depends
 * on how far the trigger sits from the right edge.
 */
function bubbleStyle(rect: DOMRect, side: Side): CSSProperties {
  return {
    left: rect.left + rect.width / 2,
    top: side === "top" ? rect.top - GAP : rect.bottom + GAP,
    transform: side === "top" ? "translate(-50%, -100%)" : "translate(-50%, 0)",
  };
}

/**
 * Keep a mounted bubble on screen: shift it sideways past either edge, and
 * move it to the other side of the trigger when the requested side has no room.
 */
/** Write a bubbleStyle onto the element. The DOM, unlike React, ignores a bare number. */
function place(el: HTMLSpanElement, rect: DOMRect, side: Side) {
  const s = bubbleStyle(rect, side);
  el.style.left = `${s.left}px`;
  el.style.top = `${s.top}px`;
  el.style.transform = String(s.transform);
}

function keepInViewport(el: HTMLSpanElement | null, rect: DOMRect, side: Side) {
  if (!el) return;
  // React can call this more than once. Reset before measuring.
  place(el, rect, side);
  el.style.marginLeft = "";
  let box = el.getBoundingClientRect();
  if (box.top < EDGE && side === "top") place(el, rect, "bottom");
  if (box.bottom > window.innerHeight - EDGE && side === "bottom") place(el, rect, "top");
  box = el.getBoundingClientRect();
  const over = box.right - (window.innerWidth - EDGE);
  const shift = box.left < EDGE ? EDGE - box.left : over > 0 ? -over : 0;
  if (shift !== 0) el.style.marginLeft = `${shift}px`;
}

/** See the note above. */
export function Tooltip({
  label,
  side = "top",
  children,
  className = "",
}: {
  label: ReactNode;
  side?: Side;
  children: ReactNode;
  className?: string;
}) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();

  const open = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setRect(r);
  };
  const close = () => setRect(null);
  // An empty label turns the tooltip off. A host uses this while its own
  // popover is open.
  const hasLabel = label != null && label !== false && label !== "";

  return (
    <span
      ref={ref}
      className={`inline-flex ${className}`}
      onMouseEnter={open}
      onMouseLeave={close}
      onFocus={open}
      onBlur={close}
      aria-describedby={rect && hasLabel ? id : undefined}
    >
      {children}
      {rect &&
        hasLabel &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            ref={(el) => keepInViewport(el, rect, side)}
            // w-max sizes the bubble to its label. Without it a fixed box near
            // the right edge shrinks to the space left, and the text spills out.
            className="fixed z-50 w-max max-w-[min(20rem,calc(100vw-0.5rem))] whitespace-normal [overflow-wrap:anywhere] text-[11px] leading-snug px-2.5 py-1.5 pointer-events-none"
            style={{
              ...bubbleStyle(rect, side),
              backgroundColor: "var(--color-bg-tertiary)",
              color: "var(--color-text-primary)",
              boxShadow:
                "0 0 0 1px var(--color-border-default), 0 6px 18px rgba(0,0,0,0.5)",
            }}
          >
            {label}
          </span>,
          document.body,
        )}
    </span>
  );
}
