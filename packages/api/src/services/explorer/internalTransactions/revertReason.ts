import { decodeErrorResult, parseAbiItem, type Abi, type Hex } from "viem";
import { mapWithConcurrency } from "../../../lib/mapWithConcurrency.js";
import { currentChainId } from "../../chains/context.js";
import { fetchAbi } from "../../decoder/fetchAbi.js";
import { lookupSelectors } from "../../signatures.js";
import type { CallFrame } from "../../tracer.js";

/**
 * Revert data is attacker-controlled. Dynamic arrays in ABI encoding can point
 * many offsets at one blob, so a small input decodes to a large output. Data
 * over this many bytes is never decoded as a custom error.
 */
export const MAX_REVERT_DATA_BYTES = 4096;

/** Signature candidates tried for one selector, in registry order. */
export const MAX_SIGNATURE_CANDIDATES = 5;

/** Longest reason returned, in characters. A longer one ends in "…". */
export const MAX_REASON_CHARACTERS = 512;

/**
 * Distinct contract addresses and selectors resolved for one trace. A key past
 * this budget is not looked up, so its calls keep the bare selector.
 */
export const MAX_DISTINCT_LOOKUPS_PER_TRACE = 20;

/** ABI fetches in flight at once for one trace. */
export const MAX_CONCURRENT_ABI_FETCHES = 4;

/**
 * Custom-error decodes per trace. Identical revert data is decoded once and
 * shared. Past this budget, a new decode is not attempted and the call keeps
 * the bare selector.
 */
export const MAX_CUSTOM_ERROR_DECODES_PER_TRACE = 50;

/**
 * The answers a trace's revert reasons need. Built once by
 * `prefetchRevertLookup`, then read synchronously, so no call waits on a
 * network.
 */
export interface RevertLookup {
  /** The verified ABI of the contract at `address` on the chain the trace ran on, or null. */
  abiFor(address: string): Abi | null;
  /** Candidate text signatures, such as `ERC20InsufficientBalance(address,uint256,uint256)`, for a selector. */
  signaturesFor(selector: string): string[];
}

/** The outside sources a prefetch reads. Injected so the tests run offline. */
export interface RevertLookupDeps {
  fetchAbi: (address: string) => Promise<Abi | null>;
  /** Candidate text signatures for each selector, keyed by lowercase selector. */
  lookupSignatures: (selectors: string[]) => Promise<Record<string, string[]>>;
}

const defaultDeps: RevertLookupDeps = {
  fetchAbi: async (address) => {
    try {
      return await fetchAbi(address);
    } catch {
      return null;
    }
  },
  lookupSignatures: async (selectors) => {
    try {
      const matches = await lookupSelectors(selectors);
      return Object.fromEntries(
        Object.entries(matches).map(([selector, list]) => [
          selector,
          list.map((match) => match.textSignature),
        ]),
      );
    } catch {
      return {}; // The selector source is down, so reasons keep their selectors.
    }
  },
};

/**
 * Resolve every ABI and signature a trace's custom errors can need, in one
 * pass before any decoding. Distinct keys are collected first, capped at
 * `MAX_DISTINCT_LOOKUPS_PER_TRACE`, then resolved: selectors in one batch, ABIs
 * with at most `MAX_CONCURRENT_ABI_FETCHES` in flight. The ABI keys carry the
 * active chain id.
 */
export async function prefetchRevertLookup(
  root: CallFrame,
  deps: RevertLookupDeps = defaultDeps,
): Promise<RevertLookup> {
  const chainId = currentChainId();
  const keys = distinctLookupKeys(allFrames(root), chainId);
  const [abiEntries, signatureMap] = await Promise.all([
    mapWithConcurrency([...keys.addresses], MAX_CONCURRENT_ABI_FETCHES, async ([key, address]) => ({
      key,
      abi: await deps.fetchAbi(address),
    })),
    deps.lookupSignatures([...keys.selectors]),
  ]);
  const abis = new Map(abiEntries.map(({ key, abi }) => [key, abi]));
  const signatures = new Map(Object.entries(signatureMap));
  return {
    abiFor: (address) => abis.get(addressKey(chainId, address)) ?? null,
    signaturesFor: (selector) => signatures.get(selector.toLowerCase()) ?? [],
  };
}

interface LookupKeys {
  /** ABI key (chain and address) mapped to the address to fetch. */
  addresses: Map<string, string>;
  selectors: Set<string>;
}

function distinctLookupKeys(frames: CallFrame[], chainId: number): LookupKeys {
  const addresses = new Map<string, string>();
  const selectors = new Set<string>();
  const admitted = (): number => addresses.size + selectors.size;
  for (const frame of frames) {
    const data = customErrorData(frame);
    if (!data) continue;
    const selector = data.slice(0, 10).toLowerCase();
    const key = addressKey(chainId, frame.to ?? "");
    if (frame.to && !addresses.has(key) && admitted() < MAX_DISTINCT_LOOKUPS_PER_TRACE) {
      addresses.set(key, frame.to);
    }
    if (!selectors.has(selector) && admitted() < MAX_DISTINCT_LOOKUPS_PER_TRACE) {
      selectors.add(selector);
    }
  }
  return { addresses, selectors };
}

function addressKey(chainId: number, address: string): string {
  return `${chainId}:${address.toLowerCase()}`;
}

/**
 * Cut a reason to `MAX_REASON_CHARACTERS`, marking the cut with "…".
 */
export function trimReason(reason: string): string {
  if (reason.length <= MAX_REASON_CHARACTERS) return reason;
  return `${reason.slice(0, MAX_REASON_CHARACTERS - 1)}…`;
}

/**
 * Why a call failed, in words, or null when it succeeded or gave no reason.
 *
 * Order of the attempts: viem's built-in `Error(string)` and `Panic(uint256)`
 * first. Any other revert data is a custom error. Its name and arguments come
 * from the callee's verified ABI, then from the first registered signature
 * that decodes the data. Failing both, its selector is all that can be said.
 * A failure that returns no data, such as "out of gas", is named by the node.
 */
export function revertReasonOf(
  frame: Pick<CallFrame, "error" | "output" | "to">,
  lookup: RevertLookup,
): string | null {
  return withLimit(reasonOrNull(frame, lookup, newDecodeState()));
}

function withLimit(reason: string | null): string | null {
  return reason === null ? null : trimReason(reason);
}

/** Per-trace state for custom-error decodes: the memo and the decodes left. */
interface DecodeState {
  memo: Map<string, string | null>;
  decodesLeft: number;
}

function newDecodeState(): DecodeState {
  return { memo: new Map(), decodesLeft: MAX_CUSTOM_ERROR_DECODES_PER_TRACE };
}

/**
 * The revert reason of every call in a trace, keyed by frame. The root is
 * included, because its reason is the transaction's own. Calls with identical
 * revert data share one decode, and the trace gets at most
 * `MAX_CUSTOM_ERROR_DECODES_PER_TRACE` custom-error decodes.
 */
export function revertReasonsByFrame(
  root: CallFrame,
  lookup: RevertLookup,
): Map<CallFrame, string | null> {
  const state = newDecodeState();
  return new Map(
    allFrames(root).map((frame) => [
      frame,
      withLimit(reasonOrNull(frame, lookup, state)),
    ]),
  );
}

function allFrames(root: CallFrame): CallFrame[] {
  return [root, ...(root.calls ?? []).flatMap(allFrames)];
}

function reasonOrNull(
  frame: Pick<CallFrame, "error" | "output" | "to">,
  lookup: RevertLookup,
  state: DecodeState,
): string | null {
  if (!frame.error) return null;
  const data = (frame.output ?? "0x") as Hex;
  if (data.length < 10) {
    return frame.error === "execution reverted" ? null : frame.error;
  }
  const standard = decodeStandardError(data);
  if (standard) return standard.reason;
  const named = namedCustomError(data, frame.to, lookup, state);
  return named ?? `custom error ${data.slice(0, 10)}`;
}

/** The data of a call that reverted with a custom error, or null when it needs no custom decode. */
function customErrorData(frame: Pick<CallFrame, "error" | "output">): Hex | null {
  if (!frame.error) return null;
  const data = (frame.output ?? "0x") as Hex;
  if (data.length < 10 || exceedsDecodeLimit(data)) return null;
  return decodeStandardError(data) ? null : data;
}

/** True when revert data is too large to decode as a custom error. */
function exceedsDecodeLimit(data: Hex): boolean {
  return (data.length - 2) / 2 > MAX_REVERT_DATA_BYTES;
}

/** `{ reason }` for revert data viem knows, or null for a custom error. */
function decodeStandardError(data: Hex): { reason: string | null } | null {
  try {
    const { errorName, args } = decodeErrorResult({ abi: [], data });
    const value = (args as readonly unknown[] | undefined)?.[0];
    if (errorName === "Panic") {
      return { reason: `Panic(0x${(value as bigint).toString(16)})` };
    }
    return { reason: String(value ?? "") || null };
  } catch {
    return null;
  }
}

/**
 * The custom-error name and arguments, memoized per (chain, address, data) and
 * counted against the trace's decode budget. A repeat costs no decode.
 */
function namedCustomError(
  data: Hex,
  address: string | undefined,
  lookup: RevertLookup,
  state: DecodeState,
): string | null {
  if (exceedsDecodeLimit(data)) return null;
  const memoKey = `${addressKey(currentChainId(), address ?? "")}:${data}`;
  if (state.memo.has(memoKey)) return state.memo.get(memoKey) ?? null;
  if (state.decodesLeft <= 0) return null;
  state.decodesLeft -= 1;
  const named = decodeCustomError(data, address, lookup);
  state.memo.set(memoKey, named);
  return named;
}

function decodeCustomError(
  data: Hex,
  address: string | undefined,
  lookup: RevertLookup,
): string | null {
  const abi = address ? lookup.abiFor(address) : null;
  const fromAbi = abi ? decodeWithAbi(data, abi) : null;
  if (fromAbi) return fromAbi;
  return firstDecodedSignature(data, lookup.signaturesFor(data.slice(0, 10)));
}

/** An error parameter type that viem can decode without a large expansion. */
interface ErrorParameter {
  readonly type: string;
  readonly components?: readonly ErrorParameter[];
}

/** True for a type whose size depends on its value: bytes, string, and any array. */
function isDynamicParameter(parameter: ErrorParameter): boolean {
  if (parameter.type === "bytes" || parameter.type === "string") return true;
  if (parameter.type.endsWith("]")) return true;
  if (parameter.type === "tuple") {
    return (parameter.components ?? []).some(isDynamicParameter);
  }
  return false;
}

/**
 * True when a parameter is an array whose elements are dynamic (a nested array,
 * `bytes[]`, `string[]`, or an array of tuples with a dynamic field), or holds
 * one. Each level of such an array multiplies the offsets an input can reuse.
 */
function holdsNestedArray(parameter: ErrorParameter): boolean {
  if (parameter.type.endsWith("]")) {
    const element = {
      type: parameter.type.replace(/\[\d*\]$/, ""),
      components: parameter.components,
    };
    return isDynamicParameter(element);
  }
  return (parameter.components ?? []).some(holdsNestedArray);
}

/** The ABI without its error items that take a nested dynamic array. Those fall back to the selector. */
function withoutNestedArrayErrors(abi: Abi): Abi {
  return abi.filter(
    (item) =>
      item.type !== "error" ||
      !item.inputs.some((input) => holdsNestedArray(input as ErrorParameter)),
  );
}

/** `Name(arg, arg)` for data the ABI covers, or null when it does not. */
function decodeWithAbi(data: Hex, abi: Abi): string | null {
  try {
    const { errorName, args } = decodeErrorResult({
      abi: withoutNestedArrayErrors(abi),
      data,
    });
    const values = (args as readonly unknown[] | undefined) ?? [];
    const writer = { text: `${errorName}(` };
    for (let index = 0; index < values.length && writer.text.length < MAX_REASON_CHARACTERS; index += 1) {
      if (index > 0) appendText(writer, ", ");
      appendValue(writer, values[index]);
    }
    return `${writer.text})`;
  } catch {
    return null;
  }
}

/** The first candidate that decodes the data. A candidate that does not parse is skipped. */
function firstDecodedSignature(data: Hex, textSignatures: readonly string[]): string | null {
  for (const textSignature of textSignatures.slice(0, MAX_SIGNATURE_CANDIDATES)) {
    const item = parseErrorSignature(textSignature);
    const decoded = item ? decodeWithAbi(data, [item]) : null;
    if (decoded) return decoded;
  }
  return null;
}

function parseErrorSignature(textSignature: string): Abi[number] | null {
  try {
    return parseAbiItem(`error ${textSignature}`) as Abi[number];
  } catch {
    return null;
  }
}

interface TextWriter {
  text: string;
}

/** Append as much of `piece` as fits under the reason cap. */
function appendText(writer: TextWriter, piece: string): void {
  writer.text += piece.slice(0, Math.max(0, MAX_REASON_CHARACTERS - writer.text.length));
}

/** Append a decoded value, stopping as soon as the reason is full. */
function appendValue(writer: TextWriter, value: unknown): void {
  if (writer.text.length >= MAX_REASON_CHARACTERS) return;
  if (typeof value === "bigint") return appendText(writer, value.toString());
  if (!Array.isArray(value)) return appendText(writer, String(value));
  appendText(writer, "[");
  for (let index = 0; index < value.length && writer.text.length < MAX_REASON_CHARACTERS; index += 1) {
    if (index > 0) appendText(writer, ", ");
    appendValue(writer, value[index]);
  }
  appendText(writer, "]");
}
