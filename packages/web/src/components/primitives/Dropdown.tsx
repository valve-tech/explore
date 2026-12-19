import { useEffect, type ReactNode } from "react";
import { Icon } from "@iconify/react";
import { usePopover } from "./usePopover";
import { Popover, moveFocus } from "./Popover";
import { menuWantWidth } from "./popoverPlacement";

export interface DropdownOption<T extends string> {
  value: T;
  label: ReactNode;
}

/** One option row is about this tall, so the list can ask for its height. */
const ROW_H = 28;

/**
 * Menu-based replacement for native <select>, which renders inconsistently
 * across browsers/OSes and can't be themed. A button opens a listbox styled
 * with the app's box-shadow borders.
 *
 * The list renders through <Popover>, so a card or table with overflow never
 * clips it, and it opens upward near the bottom of the viewport.
 *
 * Keyboard: Enter/Space on the button opens the list and focuses the
 * selected option. ArrowUp/ArrowDown/Home/End move, Enter picks, Escape
 * closes, and Tab closes and moves on. Focus returns to the button.
 */
export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  align = "left",
  className = "",
  buttonClassName = "",
}: {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  align?: "left" | "right";
  className?: string;
  buttonClassName?: string;
}) {
  const pop = usePopover<HTMLButtonElement>({
    align,
    wantHeight: options.length * ROW_H + 8,
    wantWidth: menuWantWidth(options.map((o) => o.label)),
  });
  const { open, panelRef } = pop;

  // Move focus into the list when it opens, onto the selected option.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const target =
      panel?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      panel?.querySelector<HTMLElement>('[role="option"]');
    target?.focus();
  }, [open, panelRef]);

  const current = options.find((o) => o.value === value);

  return (
    <div className={`relative inline-block max-w-full ${className}`}>
      <button
        ref={pop.triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={pop.toggle}
        className={`flex items-center gap-inline max-w-full px-2.5 py-1.5 text-xs transition-colors theme-input-bg theme-text-secondary bs-in-muted ${buttonClassName}`}
      >
        <span className="min-w-0 truncate">{current?.label ?? value}</span>
        <Icon
          icon="heroicons:chevron-down"
          className="w-3 h-3 shrink-0 theme-text-muted"
        />
      </button>

      <Popover
        place={pop.place}
        panelRef={panelRef}
        role="listbox"
        ariaLabel={ariaLabel}
        className="card theme-card-bg"
        onKeyDown={(e) => {
          if (moveFocus(panelRef.current, e.key, '[role="option"]')) e.preventDefault();
        }}
      >
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => {
                onChange(o.value);
                pop.close(true);
              }}
              className={`w-full flex items-center gap-inline px-3 py-1.5 text-xs text-left [overflow-wrap:anywhere] transition-colors bg-transparent ${selected ? "theme-accent" : "theme-text"}`}
            >
              <Icon
                icon="heroicons:check"
                className="w-3 h-3 shrink-0"
                style={{ opacity: selected ? 1 : 0 }}
              />
              {o.label}
            </button>
          );
        })}
      </Popover>
    </div>
  );
}
