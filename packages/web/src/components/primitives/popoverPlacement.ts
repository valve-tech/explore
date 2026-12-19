/**
 * Where a popover goes, given its trigger's rect. Pure, so the tests pin it.
 *
 * A popover renders through a portal with `position: fixed`, so no
 * overflow ancestor (a card, a table, a scroll area) can clip it.
 *
 * - `side: "below"` (the default) opens under the trigger, and over it when
 *   the space below is too small and the space above is larger.
 * - `side: "right"` opens beside the trigger, and on its left when the
 *   space on the right is too small and the left is larger.
 *
 * The size is capped to the room on the chosen side, so a long list scrolls
 * inside the popover instead of leaving the viewport. When even that room is
 * smaller than MIN_POPOVER_HEIGHT, the popover may overlap its trigger rather
 * than open as an empty box.
 */

/** Keep this many pixels between the popover and the viewport edge. */
export const POPOVER_EDGE = 4;
/** The gap between the trigger and the popover. */
export const POPOVER_GAP = 4;
/** A popover is never shorter than this: about two menu rows. */
export const MIN_POPOVER_HEIGHT = 64;

export interface PopoverPlacement {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  minWidth?: number;
  maxWidth: number;
  maxHeight: number;
}

type Rect = Pick<DOMRect, "top" | "bottom" | "left" | "right" | "width">;

export interface PlaceOptions {
  side?: "below" | "right";
  /** Which trigger edge a "below" popover lines up with. */
  align?: "left" | "right";
  /** The height the popover would like. Decides when to flip. */
  wantHeight?: number;
  /**
   * The width the popover would like. A "right" popover flips to the left of
   * its trigger, and a "below" popover lines up with the other trigger edge,
   * when the chosen side has less room than this and the other side has more.
   */
  wantWidth?: number;
}

/**
 * The width a menu of these labels would like, so a menu near the right edge
 * lines up with the other trigger edge instead of being squeezed. Estimated
 * from the longest text label at the menu's 12px type; labels that are not
 * text do not count.
 */
export function menuWantWidth(labels: readonly unknown[]): number | undefined {
  const longest = Math.max(0, ...labels.map((label) => (typeof label === "string" ? label.length : 0)));
  return longest === 0 ? undefined : longest * 7 + 44;
}

export function placePopover(
  anchor: Rect,
  viewport: { width: number; height: number },
  opts: PlaceOptions = {},
): PopoverPlacement {
  return opts.side === "right"
    ? placeBeside(anchor, viewport, opts)
    : placeBelow(anchor, viewport, opts);
}

function placeBelow(
  anchor: Rect,
  viewport: { width: number; height: number },
  opts: PlaceOptions,
): PopoverPlacement {
  const want = opts.wantHeight ?? 240;
  const below = viewport.height - anchor.bottom - POPOVER_GAP - POPOVER_EDGE;
  const above = anchor.top - POPOVER_GAP - POPOVER_EDGE;
  const up = below < want && above > below;
  const room = up ? above : below;

  let vertical: Pick<PopoverPlacement, "top" | "bottom" | "maxHeight">;
  if (room >= MIN_POPOVER_HEIGHT) {
    vertical = up
      ? { bottom: viewport.height - anchor.top + POPOVER_GAP, maxHeight: room }
      : { top: anchor.bottom + POPOVER_GAP, maxHeight: room };
  } else {
    // Too little room on either side: pin inside the viewport, over the trigger.
    const maxHeight = Math.max(0, viewport.height - 2 * POPOVER_EDGE);
    const height = Math.min(want, maxHeight);
    const top = clamp(anchor.bottom + POPOVER_GAP, POPOVER_EDGE, viewport.height - POPOVER_EDGE - height);
    vertical = { top, maxHeight };
  }

  // Line up with the requested trigger edge unless that leaves less than the
  // wanted width and the other edge leaves more.
  const roomIfRight = anchor.right - POPOVER_EDGE;
  const roomIfLeft = viewport.width - anchor.left - POPOVER_EDGE;
  let align = opts.align ?? "left";
  if (opts.wantWidth !== undefined) {
    if (align === "right" && roomIfRight < opts.wantWidth && roomIfLeft > roomIfRight) align = "left";
    else if (align === "left" && roomIfLeft < opts.wantWidth && roomIfRight > roomIfLeft) align = "right";
  }
  const horizontal =
    align === "right"
      ? (() => {
          const right = clamp(viewport.width - anchor.right, POPOVER_EDGE, viewport.width);
          return { right, maxWidth: Math.max(0, viewport.width - right - POPOVER_EDGE) };
        })()
      : (() => {
          const left = clamp(anchor.left, POPOVER_EDGE, viewport.width);
          return { left, maxWidth: Math.max(0, viewport.width - left - POPOVER_EDGE) };
        })();

  return {
    ...vertical,
    ...horizontal,
    minWidth: Math.min(anchor.width, horizontal.maxWidth),
  };
}

function placeBeside(
  anchor: Rect,
  viewport: { width: number; height: number },
  opts: PlaceOptions,
): PopoverPlacement {
  const want = opts.wantWidth ?? 320;
  const rightRoom = viewport.width - anchor.right - POPOVER_GAP - POPOVER_EDGE;
  const leftRoom = anchor.left - POPOVER_GAP - POPOVER_EDGE;
  const flip = rightRoom < want && leftRoom > rightRoom;
  const maxHeight = Math.max(0, viewport.height - 2 * POPOVER_EDGE);
  const height = Math.min(opts.wantHeight ?? 160, maxHeight);
  const top = clamp(anchor.top, POPOVER_EDGE, viewport.height - POPOVER_EDGE - height);
  return flip
    ? { top, right: viewport.width - anchor.left + POPOVER_GAP, maxWidth: Math.max(0, leftRoom), maxHeight }
    : { top, left: anchor.right + POPOVER_GAP, maxWidth: Math.max(0, rightRoom), maxHeight };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(v, Math.max(lo, hi)));
}
