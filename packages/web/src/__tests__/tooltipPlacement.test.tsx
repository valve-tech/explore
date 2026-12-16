import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Tooltip } from "../components/primitives/Tooltip";

const rect = (top: number, left: number, w: number, h: number) =>
  ({ top, left, bottom: top + h, right: left + w, width: w, height: h, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

/** Trigger at `trigger`; the bubble measures as if placed by its own style. */
function mockRects(trigger: DOMRect, bubble: { w: number; h: number }) {
  return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.getAttribute("role") !== "tooltip") return trigger;
    const left = parseFloat(this.style.left) - bubble.w / 2 + (parseFloat(this.style.marginLeft) || 0);
    const up = this.style.transform.includes("-100%");
    const top = parseFloat(this.style.top) - (up ? bubble.h : 0);
    return rect(top, left, bubble.w, bubble.h);
  });
}

describe("Tooltip placement", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sizes the bubble to its label and lets long text wrap", () => {
    mockRects(rect(400, 400, 80, 20), { w: 100, h: 20 });
    render(<Tooltip label="A label"><button>t</button></Tooltip>);
    fireEvent.mouseEnter(screen.getByText("t").parentElement!);
    const tip = screen.getByRole("tooltip");
    expect(tip.className).toContain("w-max");
    expect(tip.className).toContain("whitespace-normal");
  });

  it("opens below the trigger when there is no room above", () => {
    mockRects(rect(10, 400, 80, 28), { w: 200, h: 27 });
    render(<Tooltip label="Near the top"><button>t</button></Tooltip>);
    fireEvent.mouseEnter(screen.getByText("t").parentElement!);
    const tip = screen.getByRole("tooltip");
    expect(tip.style.top).toBe(`${10 + 28 + 7}px`);
    expect(tip.style.transform).not.toContain("-100%");
  });

  it("shifts left to stay inside the right edge", () => {
    mockRects(rect(400, window.innerWidth - 20, 16, 16), { w: 240, h: 27 });
    render(<Tooltip label="Near the right"><button>t</button></Tooltip>);
    fireEvent.mouseEnter(screen.getByText("t").parentElement!);
    expect(parseFloat(screen.getByRole("tooltip").style.marginLeft)).toBeLessThan(0);
  });
});
