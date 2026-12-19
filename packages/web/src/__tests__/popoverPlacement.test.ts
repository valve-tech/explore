import { describe, expect, it } from "vitest";
import { menuWantWidth, MIN_POPOVER_HEIGHT, placePopover, POPOVER_EDGE, POPOVER_GAP } from "../components/primitives/popoverPlacement";

const vp = { width: 1440, height: 900 };
const rect = (top: number, left = 100, w = 80, h = 30) => ({ top, bottom: top + h, left, right: left + w, width: w });

describe("placePopover below", () => {
  it("opens below when there is room", () => {
    const p = placePopover(rect(100), vp, { wantHeight: 120 });
    expect(p.top).toBe(130 + POPOVER_GAP);
    expect(p.bottom).toBeUndefined();
    expect(p.maxHeight).toBe(900 - 130 - POPOVER_GAP - POPOVER_EDGE);
  });
  it("opens above near the bottom of the viewport", () => {
    const p = placePopover(rect(845), vp, { wantHeight: 120 });
    expect(p.top).toBeUndefined();
    expect(p.bottom).toBe(900 - 845 + POPOVER_GAP);
    expect(p.maxHeight).toBe(845 - POPOVER_GAP - POPOVER_EDGE);
  });
  it("never opens as an empty box when both sides are tiny", () => {
    const short = { width: 400, height: 100 };
    const p = placePopover(rect(30, 10, 80, 40), short, { wantHeight: 120 });
    expect(p.maxHeight).toBeGreaterThanOrEqual(MIN_POPOVER_HEIGHT);
    expect(p.top).toBeGreaterThanOrEqual(POPOVER_EDGE);
  });
  it("aligns to the trigger's left or right edge and matches its width", () => {
    expect(placePopover(rect(100, 200), vp)).toMatchObject({ left: 200, minWidth: 80 });
    expect(placePopover(rect(100, 200), vp, { align: "right" })).toMatchObject({ right: 1440 - 280 });
  });
  it("caps the width so the popover cannot run off either side", () => {
    expect(placePopover(rect(100, 300), { width: 375, height: 700 }).maxWidth).toBe(375 - 300 - POPOVER_EDGE);
    expect(placePopover(rect(100, 10, 60), { width: 375, height: 700 }, { align: "right" }).maxWidth).toBe(70 - POPOVER_EDGE);
  });
  it("switches to the other trigger edge when the requested one has no room", () => {
    const phone = { width: 375, height: 740 };
    const p = placePopover(rect(400, 70, 20), phone, { align: "right", wantWidth: 200 });
    expect(p.right).toBeUndefined();
    expect(p.left).toBe(70);
    expect(p.maxWidth).toBeGreaterThanOrEqual(200);
    const q = placePopover(rect(400, 330, 20), phone, { align: "left", wantWidth: 200 });
    expect(q.left).toBeUndefined();
    expect(q.right).toBe(375 - 350);
  });
  it("keeps the requested edge without a wanted width", () => {
    expect(placePopover(rect(400, 70, 20), { width: 375, height: 740 }, { align: "right" }).right).toBe(375 - 90);
  });
  it("never sits closer than the edge margin", () => {
    expect(placePopover(rect(100, -50), vp).left).toBe(POPOVER_EDGE);
    expect(placePopover(rect(100, 1400, 80), vp, { align: "right" }).right).toBe(POPOVER_EDGE);
  });
});

describe("placePopover right", () => {
  it("opens to the right of the trigger when there is room", () => {
    const p = placePopover(rect(200, 100, 300), vp, { side: "right", wantWidth: 360 });
    expect(p.left).toBe(400 + POPOVER_GAP);
    expect(p.right).toBeUndefined();
  });
  it("flips to the left near the right edge", () => {
    const p = placePopover(rect(200, 1000, 400), vp, { side: "right", wantWidth: 360 });
    expect(p.left).toBeUndefined();
    expect(p.right).toBe(1440 - 1000 + POPOVER_GAP);
    expect(p.maxWidth).toBe(1000 - POPOVER_GAP - POPOVER_EDGE);
  });
  it("keeps the card inside the viewport vertically", () => {
    const p = placePopover(rect(880, 100, 300), vp, { side: "right", wantHeight: 110 });
    expect(p.top! + 110).toBeLessThanOrEqual(900 - POPOVER_EDGE);
  });
});

describe("menuWantWidth", () => {
  it("grows with the longest text label", () => {
    expect(menuWantWidth(["a", "abcdefghij"])).toBe(10 * 7 + 44);
  });
  it("asks for nothing when no label is text", () => {
    expect(menuWantWidth([])).toBeUndefined();
    expect(menuWantWidth([{ node: true }, ""])).toBeUndefined();
  });
  it("moves a left-aligned menu to the other edge near the right side", () => {
    const anchor = { top: 10, bottom: 38, left: 1366, right: 1436, width: 70 };
    const viewport = { width: 1440, height: 900 };
    expect(placePopover(anchor, viewport, { align: "left" }).maxWidth).toBe(70);
    const placed = placePopover(anchor, viewport, { align: "left", wantWidth: menuWantWidth(["x".repeat(60)]) });
    expect(placed.right).toBe(4);
    expect(placed.maxWidth).toBe(1432);
  });
});
