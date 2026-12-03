import { useEffect, useRef, useState } from "react";
import { placePopover, type PlaceOptions, type PopoverPlacement } from "./popoverPlacement";

/**
 * Open/close state and placement for a popover that renders through
 * <Popover> (a portal with `position: fixed`). Attach `triggerRef` to the
 * element the popover hangs from and `panelRef` to the popover.
 *
 * While open it:
 * - follows the trigger when it moves, through a scroll or a layout shift (a
 *   rAF check of its rect), and closes when the trigger scrolls fully out of
 *   the viewport or leaves the page;
 * - closes on an outside click, on Escape (focus returns to the trigger), and
 *   on a resize;
 * - closes on Tab out of the panel and returns focus to the trigger, so the
 *   next Tab continues from where the user opened it.
 */
export function usePopover<T extends HTMLElement = HTMLElement>(opts: PlaceOptions = {}) {
  const triggerRef = useRef<T>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<PopoverPlacement | null>(null);
  const open = place !== null;
  const { side, align, wantHeight, wantWidth } = opts;

  const measure = (): PopoverPlacement | null => {
    const el = triggerRef.current;
    if (!el || !el.isConnected) return null;
    return placePopover(
      el.getBoundingClientRect(),
      { width: window.innerWidth, height: window.innerHeight },
      { side, align, wantHeight, wantWidth },
    );
  };

  const openPopover = () => setPlace(measure());
  const close = (restoreFocus = false) => {
    setPlace(null);
    if (restoreFocus) triggerRef.current?.focus();
  };
  const toggle = () => (open ? close() : openPopover());

  useEffect(() => {
    if (!open) return;
    const inside = (t: EventTarget | null) =>
      t instanceof Node &&
      (triggerRef.current?.contains(t) || panelRef.current?.contains(t)) === true;
    const onDown = (e: MouseEvent) => {
      if (!inside(e.target)) setPlace(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPlace(null);
        triggerRef.current?.focus();
      } else if (e.key === "Tab" && inside(e.target) && !triggerRef.current?.contains(e.target as Node)) {
        // Focus goes back to the trigger first, so the browser's own Tab
        // then moves to the control after it.
        setPlace(null);
        triggerRef.current?.focus();
      }
    };
    const onResize = () => setPlace(null);
    let last = triggerRef.current?.getBoundingClientRect();
    let frame = requestAnimationFrame(function follow() {
      const el = triggerRef.current;
      if (!el || !el.isConnected) return setPlace(null);
      const r = el.getBoundingClientRect();
      // A zero rect means no layout (a test DOM, a hidden parent): keep open.
      const laidOut = r.width > 0 || r.height > 0;
      if (laidOut && (r.bottom <= 0 || r.top >= window.innerHeight || r.right <= 0 || r.left >= window.innerWidth)) {
        return setPlace(null);
      }
      if (!last || r.top !== last.top || r.left !== last.left || r.width !== last.width || r.height !== last.height) {
        last = r;
        setPlace(placePopover(r, { width: window.innerWidth, height: window.innerHeight }, { side, align, wantHeight, wantWidth }));
      }
      frame = requestAnimationFrame(follow);
    });
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, side, align, wantHeight, wantWidth]);

  return { triggerRef, panelRef, place, open, openPopover, close, toggle };
}
