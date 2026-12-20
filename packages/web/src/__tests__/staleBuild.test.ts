import { afterEach, expect, it, vi } from "vitest";
import { reloadOnStaleBuild } from "../lib/staleBuild";

afterEach(() => vi.useRealTimers());

it("reloads when a script is gone, but not again within a minute", () => {
  vi.useFakeTimers();
  const reload = vi.fn();
  reloadOnStaleBuild(reload);
  const fail = () => window.dispatchEvent(new Event("vite:preloadError"));

  fail();
  fail();
  expect(reload).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(60_000);
  fail();
  expect(reload).toHaveBeenCalledTimes(2);
});
