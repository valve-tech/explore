import {
  decodeErrorResult,
  parseAbiItem,
  type Abi,
  type Hex,
} from "viem";
import { currentChainId } from "../../chains/context.js";
import { fetchAbi } from "../../decoder/fetchAbi.js";
import { lookupSelector } from "../../signatures.js";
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
 * The lookups a revert reason can need. Build one per request with
 * `createRevertLookup`, so a trace with many identical reverts asks once.
 */
export interface RevertLookup {
  /** The verified ABI of the contract at `address` on the active chain, or null. */
  abiFor(address: string): Promise<Abi | null>;
  /** Candidate text signatures, such as `ERC20InsufficientBalance(address,uint256,uint256)`, for a selector. */
  signaturesFor(selector: string): Promise<string[]>;
}

/** The outside sources a `RevertLookup` reads. Injected so the tests run offline. */
export interface RevertLookupDeps {
  fetchAbi: (address: string) => Promise<Abi | null>;
  lookupSignatures: (selector: string) => Promise<string[]>;
}

const defaultDeps: RevertLookupDeps = {
  fetchAbi: (address) => fetchAbi(address),
  lookupSignatures: async (selector) => {
    try {
      const matches = await lookupSelector(selector, "function");
      return matches.map((match) => match.textSignature);
    } catch {
      return []; // The selector source is down, so the reason keeps its selector.
    }
  },
};

/**
 * A lookup that shares each answer across the calls of one request.
 *
 * The ABI key carries the chain id, because the same address can be a
 * different contract on another chain. The selector key needs no chain: the
 * signature registry is the same for every chain.
 */
export function createRevertLookup(
  deps: RevertLookupDeps = defaultDeps,
): RevertLookup {
  const abis = new Map<string, Promise<Abi | null>>();
  const signatures = new Map<string, Promise<string[]>>();
  return {
    abiFor: (address) =>
      memoize(abis, `${currentChainId()}:${address.toLowerCase()}`, () =>
        deps.fetchAbi(address),
      ),
    signaturesFor: (selector) =>
      memoize(signatures, selector.toLowerCase(), () =>
        deps.lookupSignatures(selector),
      ),
  };
}

function memoize<T>(
  cache: Map<string, Promise<T>>,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const existing = cache.get(key);
  if (existing) return existing;
  const promise = load();
  cache.set(key, promise);
  return promise;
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
export async function revertReasonOf(
  frame: Pick<CallFrame, "error" | "output" | "to">,
  lookup: RevertLookup,
): Promise<string | null> {
  const reason = await reasonWithoutLimit(frame, lookup);
  return reason === null ? null : trimReason(reason);
}

/** Cut a reason to `MAX_REASON_CHARACTERS`, marking the cut with "…". */
export function trimReason(reason: string): string {
  if (reason.length <= MAX_REASON_CHARACTERS) return reason;
  return `${reason.slice(0, MAX_REASON_CHARACTERS - 1)}…`;
}

async function reasonWithoutLimit(
  frame: Pick<CallFrame, "error" | "output" | "to">,
  lookup: RevertLookup,
): Promise<string | null> {
  if (!frame.error) return null;
  const data = (frame.output ?? "0x") as Hex;
  if (data.length < 10) {
    return frame.error === "execution reverted" ? null : frame.error;
  }
  const standard = decodeStandardError(data);
  if (standard) return standard.reason;
  const named = await namedCustomError(data, frame.to, lookup);
  return named ?? `custom error ${data.slice(0, 10)}`;
}

/** True when revert data is too large to decode as a custom error. */
function exceedsDecodeLimit(data: Hex): boolean {
  return (data.length - 2) / 2 > MAX_REVERT_DATA_BYTES;
}

/**
 * The revert reason of every call in a trace, keyed by frame. The root is
 * included, because its reason is the transaction's own.
 */
export async function revertReasonsByFrame(
  root: CallFrame,
  lookup: RevertLookup,
): Promise<Map<CallFrame, string | null>> {
  const frames = allFrames(root);
  const reasons = await Promise.all(
    frames.map((frame) => revertReasonOf(frame, lookup)),
  );
  return new Map<CallFrame, string | null>(
    frames.map((frame, index) => [frame, reasons[index] ?? null]),
  );
}

function allFrames(root: CallFrame): CallFrame[] {
  return [root, ...(root.calls ?? []).flatMap(allFrames)];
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

async function namedCustomError(
  data: Hex,
  address: string | undefined,
  lookup: RevertLookup,
): Promise<string | null> {
  if (exceedsDecodeLimit(data)) return null;
  const abi = address ? await lookup.abiFor(address) : null;
  const fromAbi = abi ? decodeWithAbi(data, abi) : null;
  if (fromAbi) return fromAbi;
  return firstDecodedSignature(data, await lookup.signaturesFor(data.slice(0, 10)));
}

/** `Name(arg, arg)` for data the ABI covers, or null when it does not. */
function decodeWithAbi(data: Hex, abi: Abi): string | null {
  try {
    const { errorName, args } = decodeErrorResult({ abi, data });
    const values = (args as readonly unknown[] | undefined) ?? [];
    return `${errorName}(${values.map(formatArgument).join(", ")})`;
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

function formatArgument(value: unknown): string {
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return `[${value.map(formatArgument).join(", ")}]`;
  return String(value);
}
