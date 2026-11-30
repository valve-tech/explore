import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { baseFeeSeries, logDomain, logTicks, tickLabel } from "../components/networkHealth/baseFeeScale";
import { BaseFeeChart } from "../components/networkHealth/BaseFeeChart";
import type { BlockStats } from "../api/networkHealth";

const blk = (n: number, wei: string) => ({ number: String(n), timestamp: n, baseFeePerGas: wei });

describe("baseFeeSeries", () => {
  it("orders oldest first and drops zero or bad base fees", () => {
    const s = baseFeeSeries([blk(3, "3000000000"), blk(2, "0"), blk(1, "x"), blk(0, "1000000000")]);
    expect(s.map((p) => p.number)).toEqual(["0", "3"]);
    expect(s[1]!.gwei).toBe(3);
  });
});

describe("log scale", () => {
  it("pads a flat series so the domain is never empty", () => {
    const [lo, hi] = logDomain([5, 5]);
    expect(hi).toBeGreaterThan(lo);
  });
  it("returns a safe domain for no positive values", () => {
    expect(logDomain([0])).toEqual([0, 1]);
  });
  it("uses only decades across a wide range", () => {
    expect(logTicks([-0.5, 6.5])).toEqual([1, 10, 100, 1000, 10000, 1e5, 1e6]);
  });
  it("adds 2x and 5x steps across a narrow range", () => {
    expect(logTicks([5.2, 6.4])).toEqual([2e5, 5e5, 1e6, 2e6]);
  });
  it("adds every step across a very narrow range", () => {
    expect(logTicks([5.6, 6.1])).toEqual([4e5, 5e5, 6e5, 7e5, 8e5, 9e5, 1e6]);
  });
  it("returns what it can for a sliver of a decade", () => {
    expect(logTicks([5.71, 5.75])).toEqual([]);
  });
  it("labels ticks compactly", () => {
    expect(tickLabel(500000)).toBe("500K");
    expect(tickLabel(2e6)).toBe("2M");
    expect(tickLabel(0.001)).toBe("0.001");
    expect(tickLabel(50)).toBe("50");
  });
});

describe("BaseFeeChart", () => {
  const blocks = [blk(2, "505329940000000"), blk(1, "400000000000000")] as unknown as BlockStats[];
  it("renders nothing with fewer than two points", () => {
    const { container } = render(<BaseFeeChart blocks={blocks.slice(0, 1)} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("shows the hovered block's exact base fee", () => {
    render(<BaseFeeChart blocks={blocks} />);
    const plot = screen.getByTestId("basefee-plot");
    plot.getBoundingClientRect = () => ({ left: 0, width: 100, top: 0, height: 160, right: 100, bottom: 160, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.mouseMove(plot, { clientX: 100 });
    expect(screen.getByRole("tooltip").textContent).toContain("505,329.94 gwei");
    expect(screen.getByRole("tooltip").textContent).toContain("#2");
    fireEvent.mouseLeave(plot);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
