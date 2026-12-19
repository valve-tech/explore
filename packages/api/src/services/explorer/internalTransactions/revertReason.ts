import { decodeErrorResult, type Hex } from "viem";
import type { CallFrame } from "../../tracer.js";

/**
 * Why a call failed, in words, or null when it succeeded or gave no reason.
 *
 * viem knows the two errors Solidity builds in, `Error(string)` and
 * `Panic(uint256)`. Any other revert data is a custom error, and without the
 * contract's ABI its selector is all that can be said. A failure that returns
 * no data, such as "out of gas", is named by the node.
 */
export function revertReasonOf(
  frame: Pick<CallFrame, "error" | "output">,
): string | null {
  if (!frame.error) return null;
  const data = frame.output ?? "0x";
  if (data.length < 10) {
    return frame.error === "execution reverted" ? null : frame.error;
  }
  try {
    const { errorName, args } = decodeErrorResult({ abi: [], data: data as Hex });
    const value = (args as readonly unknown[] | undefined)?.[0];
    if (errorName === "Panic") return `Panic(0x${(value as bigint).toString(16)})`;
    return String(value ?? "") || null;
  } catch {
    return `custom error ${data.slice(0, 10)}`;
  }
}
