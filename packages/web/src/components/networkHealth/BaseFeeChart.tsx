import { useState } from "react";
import type { BlockStats } from "../../api/networkHealth";
import { formatGwei } from "../../lib/format/tokenAmount";
import { baseFeeSeries, logDomain, logTicks, tickLabel } from "./baseFeeScale";
import { tooltipPosition } from "./FeeLadder";

/**
 * The base fee of each block in the window, on a log scale in gwei.
 * One series, so the title names it and there is no legend.
 */

const W = 1000;
const H = 160;

export function BaseFeeChart({ blocks }: { blocks: BlockStats[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const points = baseFeeSeries(blocks);
  if (points.length < 2) return null;

  const [lo, hi] = logDomain(points.map((p) => p.gwei));
  const xAt = (i: number) => (i / (points.length - 1)) * W;
  const yAt = (gwei: number) => H - ((Math.log10(gwei) - lo) / (hi - lo)) * H;
  const line = points.map((p, i) => `${i ? "L" : "M"}${xAt(i).toFixed(1)},${yAt(p.gwei).toFixed(1)}`).join("");
  const ticks = logTicks([lo, hi]);
  const byNumber = new Map(blocks.map((b) => [b.number, b.baseFeePerGas]));
  const cur = hover === null ? null : points[hover]!;

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    setHover(Math.round(f * (points.length - 1)));
  }

  return (
    <section className="card p-2 sm:p-4 space-y-stack" aria-label="Base fee per block">
      <div className="flex items-baseline justify-between gap-row">
        <h2 className="text-sm theme-text">Base fee</h2>
        <span className="text-xs theme-text-muted">gwei · log scale · oldest → newest</span>
      </div>
      <div className="flex gap-inline">
        <div className="relative w-12 shrink-0 text-right text-xs num theme-text-muted" style={{ height: H }}>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(yAt(t) / H) * 100}%` }}
            >
              {tickLabel(t)}
            </span>
          ))}
        </div>
        <div
          className="relative min-w-0 flex-1"
          style={{ height: H }}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          data-testid="basefee-plot"
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label="Base fee in gwei per block, log scale">
            {ticks.map((t) => (
              <line key={t} x1={0} x2={W} y1={yAt(t)} y2={yAt(t)} stroke="var(--color-border-muted)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {cur && (
              <line x1={xAt(hover!)} x2={xAt(hover!)} y1={0} y2={H} stroke="var(--color-text-muted)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          {cur && (
            <>
              <span
                className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 bg-(--color-accent) ring-2 ring-(--color-bg-card)"
                style={{ left: `${(xAt(hover!) / W) * 100}%`, top: `${(yAt(cur.gwei) / H) * 100}%` }}
              />
              <div
                role="tooltip"
                className="pointer-events-none absolute z-10 m-2 whitespace-nowrap bg-(--color-bg-card) p-2 text-xs shadow-[0_0_0_1px_var(--color-border-default)]"
                style={tooltipPosition({ x: xAt(hover!) / W, y: yAt(cur.gwei) / H })}
              >
                <div className="theme-text-muted">block #{Number(cur.number).toLocaleString()}</div>
                <div className="num theme-text">{formatGwei(byNumber.get(cur.number) ?? null) ?? "—"} gwei</div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
