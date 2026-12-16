import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useHoldWhileHovered } from "../components/primitives/useHoldWhileHovered";

describe("useHoldWhileHovered", () => {
  it("follows the live value until the pointer enters", () => {
    const { result, rerender } = renderHook(({ v }) => useHoldWhileHovered(v), { initialProps: { v: [1] } });
    rerender({ v: [2] });
    expect(result.current.shown).toEqual([2]);
    expect(result.current.holding).toBe(false);
  });

  it("holds the value from the moment the pointer entered, then catches up", () => {
    const { result, rerender } = renderHook(({ v }) => useHoldWhileHovered(v), { initialProps: { v: [1] } });
    act(() => result.current.bind.onMouseEnter());
    rerender({ v: [2] });
    expect(result.current.shown).toEqual([1]);
    expect(result.current.holding).toBe(true);
    act(() => result.current.bind.onMouseLeave());
    expect(result.current.shown).toEqual([2]);
  });
});
