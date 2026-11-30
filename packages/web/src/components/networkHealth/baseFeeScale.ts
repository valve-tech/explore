/**
 * Log-scale helpers for the base-fee chart. Pure, so the tests pin them.
 *
 * A base fee spans orders of magnitude: about 1 gwei on Ethereum against
 * hundreds of thousands of gwei on PulseChain, and it swings within a window.
 * A linear axis flattens all but the peaks, so the chart plots log10(gwei).
 */

export interface BaseFeePoint {
  number: string;
  timestamp: number;
  gwei: number;
}

/**
 * Blocks arrive newest first. The chart reads left to right, oldest first.
 * A block with no base fee, or a zero one, has no log value, so it drops out.
 */
export function baseFeeSeries(
  blocks: readonly { number: string; timestamp: number; baseFeePerGas: string }[],
): BaseFeePoint[] {
  const out: BaseFeePoint[] = [];
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    const b = blocks[i]!;
    let wei: bigint;
    try {
      wei = BigInt(b.baseFeePerGas);
    } catch {
      continue;
    }
    if (wei <= 0n) continue;
    out.push({ number: b.number, timestamp: b.timestamp, gwei: Number(wei) / 1e9 });
  }
  return out;
}

/** The log10 domain, padded so the line never touches the top or the bottom. */
export function logDomain(values: readonly number[]): [number, number] {
  const logs = values.filter((v) => v > 0).map(Math.log10);
  if (logs.length === 0) return [0, 1];
  let lo = Math.min(...logs);
  let hi = Math.max(...logs);
  if (hi - lo < 0.2) {
    const mid = (lo + hi) / 2;
    lo = mid - 0.1;
    hi = mid + 0.1;
  }
  const pad = (hi - lo) * 0.08;
  return [lo - pad, hi + pad];
}

/**
 * Tick values inside the domain. Powers of ten come first. A narrow domain adds
 * 2× and 5× steps, then every 1×–9× step, until at least three ticks show.
 */
export function logTicks(domain: [number, number]): number[] {
  for (const steps of [[1], [1, 2, 5], [1, 2, 3, 4, 5, 6, 7, 8, 9]]) {
    const ticks = ticksWith(domain, steps);
    if (ticks.length >= 3) return ticks;
  }
  return ticksWith(domain, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
}

function ticksWith([lo, hi]: [number, number], steps: number[]): number[] {
  const ticks: number[] = [];
  for (let e = Math.floor(lo); e <= Math.ceil(hi); e += 1) {
    for (const s of steps) {
      const v = s * 10 ** e;
      const l = Math.log10(v);
      if (l >= lo && l <= hi) ticks.push(v);
    }
  }
  return ticks;
}

/** A short gwei label for an axis tick: 0.001, 2, 50, 100K, 2M. */
export function tickLabel(gwei: number): string {
  if (gwei >= 1000) {
    return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(gwei);
  }
  return String(Number(gwei.toPrecision(3)));
}
