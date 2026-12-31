import { traceTransaction, type CallFrame } from "../tracer.js";
import { lookupSelectorSummaries, type SelectorSummary } from "../signatures.js";
import {
  flattenInternalCalls,
  type InternalTransactionView,
} from "./internalTransactions/transforms.js";
import {
  createRevertLookup,
  revertReasonsByFrame,
} from "./internalTransactions/revertReason.js";
import {
  attachSignatures,
  type InternalTransactionWithSignature,
} from "./internalTransactions/signatures.js";

export type InternalTransaction = InternalTransactionWithSignature;

export interface InternalTransactionsResult {
  transactions: InternalTransaction[];
  /**
   * False when no trace source answered. An empty `transactions` is only a
   * fact about the chain when this is true.
   */
  available: boolean;
  /**
   * Why the transaction itself failed. The root call is not a row in
   * `transactions`, so its reason travels here.
   */
  revertReason: string | null;
}

/**
 * True when an empty internal-call list means "no trace source answered",
 * not "this transaction made no internal calls".
 *
 * The two empties look identical on the wire, and only the trace root tells
 * them apart. `traceTransaction` never throws: it walks cache → debug RPC →
 * anvil replay and reports total failure as `trace: null` plus an `error`
 * string. A successful trace always returns a root `CallFrame` — the
 * top-level call itself — and `flattenInternalCalls` counts only that root's
 * descendants. A plain value transfer therefore traces fine and flattens to
 * `[]`, which is an honest empty.
 *
 * So: a null root is the outage, and a present root with no children is the
 * real answer.
 */
export function isTraceUnavailable(
  root: CallFrame | null | undefined,
): root is null | undefined {
  return root === null || root === undefined;
}

function unavailable(): InternalTransactionsResult {
  return { transactions: [], available: false, revertReason: null };
}

/**
 * Internal calls (CALL / DELEGATECALL / etc.) that happened *within* the
 * given top-level transaction, flattened from the debug_traceTransaction
 * call tree (cached by the tracer; anvil-fork replay covers nodes without
 * the debug API).
 *
 * Reports `available: false` when no trace source answered, so the caller
 * never presents "the tracer is down" as "this transaction made no internal
 * calls". A chain whose RPC has no `debug_*` namespace hits that on every
 * transaction, which is exactly why it must not read as a fact.
 */
export async function getInternalTransactions(
  hash: string,
): Promise<InternalTransactionsResult> {
  let root: CallFrame | null;
  try {
    root = (await traceTransaction(hash)).trace;
  } catch {
    return unavailable();
  }

  if (isTraceUnavailable(root)) return unavailable();

  // Each reason may name a custom error from its contract's ABI or the
  // signature registry. One lookup object serves the whole trace, so repeated
  // reverts share one fetch per contract and per selector.
  const reasons = await revertReasonsByFrame(root, createRevertLookup());
  const rows = flattenInternalCalls(root, reasons);

  // Best-effort function names for the call tree. The lookup is cached and
  // batched over the page's DISTINCT selectors, so a 200-call trace of a
  // router costs a handful of them. A failure here costs the names, never the
  // trace — the tree renders with bare selectors.
  let summaries: Record<string, SelectorSummary> = {};
  try {
    summaries = await lookupSelectorSummaries(selectorsIn(rows));
  } catch {
    // Selector source unreachable — rows keep their raw selector.
  }

  return {
    transactions: attachSignatures(rows, summaries),
    available: true,
    revertReason: reasons.get(root) ?? null,
  };
}

/** The distinct 4-byte selectors a set of calls uses. */
function selectorsIn(rows: InternalTransactionView[]): string[] {
  return [
    ...new Set(
      rows
        .map((r) => (r.input.length >= 10 ? r.input.slice(0, 10) : ""))
        .filter((s) => s !== ""),
    ),
  ];
}
