/**
 * Progressive feedback for the address workspace.
 *
 * A busy address takes 15–30s to answer. A bare spinner for that long tells the
 * user nothing, so this bar names every section and its state: what has landed,
 * what is still in flight, what gave up. It disappears once every section is
 * ready — a finished page carries no chrome.
 */

import {
  failedLabels,
  outstandingLabels,
  readyCount,
  type SectionSummary,
} from "./sectionState";

const DOT_CLASS: Record<string, string> = {
  loading: "theme-warning-bg",
  ready: "theme-success-bg",
  failed: "theme-danger-bg",
};

const STATUS_WORD: Record<string, string> = {
  loading: "loading",
  ready: "ready",
  failed: "failed",
};

export function LoadStatusBar({ sections }: { sections: SectionSummary[] }) {
  const outstanding = outstandingLabels(sections);
  const failed = failedLabels(sections);
  if (outstanding.length === 0 && failed.length === 0) return null;

  const ready = readyCount(sections);

  return (
    // One line at the end of the tab row. It used to be a card above the tabs,
    // and the page jumped 80px when it went away. Named, because the section
    // loading cards are status regions too.
    <div
      className="flex items-center gap-inline px-3 text-xs whitespace-nowrap"
      role="status"
      aria-live="polite"
      aria-label="Address load progress"
    >
      {outstanding.length > 0 && <div className="spinner shrink-0" />}
      <span className="theme-text-secondary">
        <span className="num">
          {ready}/{sections.length}
        </span>
        <span className="hidden sm:inline"> sections ready</span>
        {outstanding.length > 0 && (
          <span className="hidden lg:inline theme-text-muted">
            {" "}
            — still loading {outstanding.join(", ")}
          </span>
        )}
      </span>
      <ul className="hidden sm:flex items-center gap-tight">
        {sections.map((section) => (
          <li key={section.label}>
            <span
              className={`block w-2 h-2 ${DOT_CLASS[section.state.status]}`}
              aria-label={`${section.label} ${STATUS_WORD[section.state.status]}`}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
