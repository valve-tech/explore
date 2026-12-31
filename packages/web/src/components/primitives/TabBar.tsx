import type { ReactNode } from "react";

export interface TabItem<K extends string> {
  key: K;
  label: ReactNode;
  /** A count badge after the label. Zero or absent shows no badge. */
  count?: number;
}

/**
 * The one tab strip for the app. The active tab has a tinted fill, accent
 * text, and a 3px accent bar, so it reads at a glance. A 1px line under the
 * strip joins the tabs to the panel below.
 *
 * The buttons carry `aria-current`, because colour alone does not reach a
 * screen reader. Pass `ariaLabel` when another control on the page shares a
 * tab's name, so a query can tell them apart.
 */
export function TabBar<K extends string>({
  tabs,
  active,
  onSelect,
  ariaLabel,
  size = "md",
  trailing,
}: {
  tabs: readonly TabItem<K>[];
  active: K;
  onSelect: (key: K) => void;
  ariaLabel?: string;
  /** "sm" for a strip nested inside a panel. */
  size?: "md" | "sm";
  /** Controls after the tabs, pushed to the right edge. */
  trailing?: ReactNode;
}) {
  const pad = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-sm";
  return (
    <div className="flex items-stretch shadow-[inset_0_-1px_0_0_var(--color-border-default)]">
      <nav
        aria-label={ariaLabel}
        className="flex flex-1 min-w-0 items-stretch overflow-x-auto"
      >
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onSelect(t.key)}
              aria-current={on ? "page" : undefined}
              className={`${pad} shrink-0 whitespace-nowrap inline-flex items-center gap-tight font-medium transition-colors cursor-pointer ${
                on
                  ? "theme-accent theme-accent-bg shadow-[inset_0_-3px_0_0_var(--color-accent)]"
                  : "theme-text-secondary hover:bg-(--color-bg-tertiary) hover:text-(--color-text-primary)"
              }`}
            >
              {t.label}
              {t.count !== undefined && t.count > 0 && (
                <span
                  className={`num text-[10px] px-1.5 py-0.5 ${
                    on ? "bg-(--color-accent) text-white" : "theme-tertiary-bg theme-text-secondary"
                  }`}
                >
                  {t.count.toLocaleString()}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      {/* Outside the scroll area, so a full row of tabs cannot push it out of view. */}
      {trailing && <div className="shrink-0 flex items-center">{trailing}</div>}
    </div>
  );
}
