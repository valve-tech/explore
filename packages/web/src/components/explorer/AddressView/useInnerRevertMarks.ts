import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import type { AddressTransaction } from "../../../api/explorer";
import {
  canTraceChain,
  createTraceGate,
  fetchInnerRevert,
} from "../../../lib/byoInnerCalls";

/**
 * Inner-call revert results for one page of address transactions, keyed by
 * hash. A row with no entry is pending, skipped, refused, or failed, and gets
 * no mark. Only successful rows are traced; a failed row already has its own
 * mark.
 */
export function useInnerRevertMarks(
  txs: AddressTransaction[],
  chainId: number,
): ReadonlyMap<string, boolean> {
  const pageKey = txs.map((tx) => tx.hash).join(",");
  // A new page gets a new gate, so a refusal on an earlier page does not stop it.
  // pageKey is not read in the body on purpose: it is the reset trigger.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const gate = useMemo(() => createTraceGate(), [pageKey]);
  const enabled = canTraceChain(chainId);
  const results = useQueries({
    queries: txs.map((tx) => ({
      queryKey: ["byo-inner-revert", chainId, tx.hash],
      queryFn: () => fetchInnerRevert({ chainId, hash: tx.hash, gate }),
      enabled: enabled && tx.isError === "0",
      staleTime: Infinity,
      retry: false,
    })),
  });
  const marks = new Map<string, boolean>();
  txs.forEach((tx, index) => {
    const data = results[index]?.data;
    if (data !== undefined) marks.set(tx.hash, data);
  });
  return marks;
}
