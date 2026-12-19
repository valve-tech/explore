import { formatUnits, parseUnits } from "viem";

/**
 * Render a raw base-unit integer as a human token amount — THE single place
 * chain amounts are transformed for display.
 *
 * Explore is a 1:1 mirror of chain data: storage and the API keep raw integers
 * (wei, token base units), never a derived/scaled value. Decimals are applied
 * here, at the render edge, so the stored facts stay faithful and any surface
 * can format consistently.
 *
 * `decimals === null` means the scale isn't known (e.g. a token whose
 * `decimals()` hasn't been read yet) — show the raw integer verbatim rather
 * than guessing a scale. `symbol`, when given, is appended ("1.5 USDC").
 */
export function formatTokenAmount(
  raw: bigint | string,
  decimals: number | null,
  symbol?: string | null,
): string {
  const value = typeof raw === "bigint" ? raw : BigInt(raw);
  if (decimals === null) return value.toString();
  const scaled = formatUnits(value, decimals);
  return symbol ? `${scaled} ${symbol}` : scaled;
}

export interface AmountDisplayOptions {
  /** Cap fraction digits for readability. Truncates (never rounds up) so the
   *  shown value never overstates the on-chain amount. Omit for full precision. */
  maxFractionDigits?: number;
  /** Appended after the number when present ("1,234.5 USDC"). */
  symbol?: string | null;
  /** Group the integer part with thousands separators. Default true. */
  group?: boolean;
}

/**
 * Display form of a raw base-unit amount: exact `formatUnits` scaling, then
 * thousands grouping and fraction-capping done by STRING manipulation — never
 * `Number()`/`parseFloat`, so a balance past 2^53 wei stays exact. This is the
 * one display transform UI surfaces should route through.
 */
export function formatAmountDisplay(
  raw: bigint | string,
  decimals: number | null,
  options: AmountDisplayOptions = {},
): string {
  const { maxFractionDigits, symbol, group = true } = options;
  const exact = formatTokenAmount(raw, decimals); // exact decimal string, no symbol
  let [intPart = "0", fracPart = ""] = exact.split(".");

  const negative = intPart.startsWith("-");
  if (negative) intPart = intPart.slice(1);
  if (maxFractionDigits != null) {
    ({ intPart, fracPart } = capFraction(intPart, fracPart, maxFractionDigits));
  }
  if (group) intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  fracPart = fracPart.replace(/0+$/, "");

  const body = `${negative ? "-" : ""}${intPart}${fracPart ? `.${fracPart}` : ""}`;
  return symbol ? `${body} ${symbol}` : body;
}

/**
 * Cap a decimal's fraction to `maxFrac` digits with base-10 round-half-up,
 * carrying into the integer part when needed (0.9996 → 1.000). All-bigint, so
 * it's exact for arbitrarily large integer parts — no float rounding.
 */
function capFraction(
  intPart: string,
  fracPart: string,
  maxFrac: number,
): { intPart: string; fracPart: string } {
  if (fracPart.length <= maxFrac) return { intPart, fracPart };
  const kept = fracPart.slice(0, maxFrac);
  const roundUp = fracPart.charCodeAt(maxFrac) - 48 >= 5;
  if (!roundUp) return { intPart, fracPart: kept };

  // Increment the integer formed by (intPart + kept) by one ulp, then re-split.
  const incremented = (BigInt(intPart + kept) + 1n).toString();
  if (maxFrac === 0) return { intPart: incremented, fracPart: "" };
  const padded = incremented.padStart(maxFrac + 1, "0"); // keep at least 1 int digit
  return {
    intPart: padded.slice(0, -maxFrac),
    fracPart: padded.slice(-maxFrac),
  };
}

/**
 * Parse a human-entered decimal amount into a raw base-unit bigint, EXACTLY
 * via viem `parseUnits` — never `Math.floor(x * 1e18)`, which rounds the input
 * through a float. Returns null for blank or malformed input, so callers treat
 * "no value" and "bad value" the same way.
 */
export function parseAmountToBase(
  human: string,
  decimals: number,
): bigint | null {
  const v = human.trim();
  if (!v) return null;
  try {
    return parseUnits(v, decimals);
  } catch {
    return null;
  }
}

const SUBSCRIPT_DIGITS = "₀₁₂₃₄₅₆₇₈₉";

/** Render a non-negative integer as Unicode subscript digits. */
function toSubscript(n: number): string {
  return String(n)
    .split("")
    .map((d) => SUBSCRIPT_DIGITS[Number(d)] ?? d)
    .join("");
}

/**
 * Compact rendering for very small magnitudes using the leading-zero-subscript
 * notation popularized by DEX UIs:
 *
 *   0.00000000123  →  "0.0₈123"   (₈ = eight leading zeros after the point)
 *
 * Operates on an EXACT decimal string (no float). Only kicks in at 3+ leading
 * zeros — below that, plain decimals read fine. Returns null when the value
 * isn't a sub-1 magnitude with enough leading zeros.
 */
export function subscriptSmallString(value: string, sigFigs = 4): string | null {
  let v = value.trim();
  const negative = v.startsWith("-");
  if (negative) v = v.slice(1);
  const [intPart = "0", fracPart = ""] = v.split(".");
  if (intPart.replace(/0/g, "") !== "" || fracPart === "") return null; // |x| >= 1
  const leadingZeros = (fracPart.match(/^0*/)?.[0].length) ?? 0;
  if (leadingZeros < 3) return null;
  const digits =
    fracPart.slice(leadingZeros, leadingZeros + sigFigs).replace(/0+$/, "") || "0";
  return `${negative ? "-" : ""}0.0${toSubscript(leadingZeros)}${digits}`;
}

/**
 * An amount capped for reading, except that a real amount never reads as zero:
 * a tiny one uses the subscript form, and any other the cap would round away
 * shows in full.
 */
export function formatCappedAmount(
  raw: bigint,
  decimals: number,
  maxFractionDigits: number,
): string {
  const small = subscriptSmallString(formatUnits(raw, decimals));
  if (small !== null) return small;
  const capped = formatAmountDisplay(raw, decimals, { maxFractionDigits });
  return raw !== 0n && /^-?0$/.test(capped) ? formatAmountDisplay(raw, decimals) : capped;
}

/**
 * Exact wei → gwei display (decimals 9): scale + group + cap, no `Number()`.
 * Returns null on null/garbage input so callers can render a placeholder.
 */
export function formatGwei(
  wei: string | null,
  maxFractionDigits = 2,
): string | null {
  if (wei == null) return null;
  try {
    return formatCappedAmount(BigInt(wei), 9, maxFractionDigits);
  } catch {
    return null;
  }
}
