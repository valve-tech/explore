const RELOADED_AT = "explore:staleBuildReload";
const MINIMUM_GAP_MS = 60_000;

/**
 * Reload the page when one of its scripts fails to load. After a deploy, an
 * open tab still asks for the old build's files, and a reload brings the new
 * build. At most once a minute, so a script that is really broken shows its
 * error instead of reloading for ever.
 */
export function reloadOnStaleBuild(reload: () => void = () => window.location.reload()): void {
  window.addEventListener("vite:preloadError", () => {
    try {
      const last = Number(sessionStorage.getItem(RELOADED_AT));
      if (Date.now() - last < MINIMUM_GAP_MS) return;
      sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    } catch {
      return; // No storage means no way to stop a loop.
    }
    reload();
  });
}
