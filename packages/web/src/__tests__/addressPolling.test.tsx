import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { settleKeyed, stateFor, LOADING } from "../components/explorer/AddressView/sectionState";
import { ADDRESS_POLL_MS, usePollTick } from "../components/explorer/AddressView/usePollTick";

const ready = (n: number) => ({ status: "ready" as const, data: n });
const failed = { status: "failed" as const, reason: "slow" };

describe("keyed section state", () => {
  it("shows the stored state only for the request it answers", () => {
    expect(stateFor({ key: "a", state: ready(1) }, "a")).toEqual(ready(1));
    expect(stateFor({ key: "a", state: ready(1) }, "b")).toBe(LOADING);
  });
  it("keeps the rows when a refresh of the same request fails", () => {
    const prev = { key: "a", state: ready(1) };
    expect(settleKeyed(prev, "a", failed)).toBe(prev);
    expect(settleKeyed(prev, "a", ready(2))).toEqual({ key: "a", state: ready(2) });
  });
  it("shows a failure for a new request", () => {
    expect(settleKeyed({ key: "a", state: ready(1) }, "b", failed)).toEqual({ key: "b", state: failed });
    expect(settleKeyed({ key: "a", state: LOADING }, "a", failed)).toEqual({ key: "a", state: failed });
  });
});

describe("usePollTick", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });
  it("counts up while the tab is visible", () => {
    const { result } = renderHook(() => usePollTick(ADDRESS_POLL_MS));
    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(ADDRESS_POLL_MS * 2));
    expect(result.current).toBe(2);
  });
  it("stops while hidden and polls at once when shown again", () => {
    const { result } = renderHook(() => usePollTick(ADDRESS_POLL_MS));
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    act(() => vi.advanceTimersByTime(ADDRESS_POLL_MS * 3));
    expect(result.current).toBe(0);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(result.current).toBe(1);
  });
});
