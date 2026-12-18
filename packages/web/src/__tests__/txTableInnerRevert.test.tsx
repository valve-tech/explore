import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "./_test-utils";
import type { AddressTransaction } from "../api/explorer";
import { RpcHttpError } from "../api/rpc";

const sendRpcRequest = vi.fn();
vi.mock("../api/rpc", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/rpc")>()),
  sendRpcRequest: (...args: unknown[]) => sendRpcRequest(...args),
}));

const endpoint = vi.hoisted(() => ({ url: null as string | null }));
vi.mock("../lib/rpcEndpoint", () => ({
  isRpcOverridden: () => endpoint.url !== null,
  resolveRpcUrl: () => endpoint.url,
}));

import { TxTable } from "../components/explorer/AddressView/TxTable";

const FROM = "0x155172653e94a7e5f0e04126803dcb6896796fbb";
const TO = "0x165c3410fc91ef562c50559f7d2289febed552d9";
const OK_HASH = "0x" + "1".repeat(64);
const CLEAN_HASH = "0x" + "2".repeat(64);
const FAILED_HASH = "0x" + "3".repeat(64);
const AMBER = "Succeeded, but an inner call reverted";

const base: AddressTransaction = {
  hash: OK_HASH,
  blockNumber: "26804224",
  timeStamp: "1781000000",
  from: FROM,
  to: TO,
  value: "0",
  valuePLS: "0",
  gas: "100000",
  gasUsed: "51000",
  gasPrice: "2000000000000",
  isError: "0",
  functionName: "transfer(address,uint256)",
  functionCandidates: 1,
  methodId: "0xa9059cbb",
  input: "0xa9059cbb",
  type: "eip1559",
  maxFeePerGas: "3000000000000",
  maxPriorityFeePerGas: "1000000000000",
};

const rows: AddressTransaction[] = [
  { ...base, hash: OK_HASH },
  { ...base, hash: CLEAN_HASH },
  { ...base, hash: FAILED_HASH, isError: "1" },
];

/** A trace reply by hash: OK_HASH has a nested revert, the others are clean. */
function traceFor(hash: string) {
  const result = hash === OK_HASH ? { calls: [{ calls: [{ error: "execution reverted" }] }] } : { calls: [{}] };
  return Promise.resolve({ jsonrpc: "2.0", id: 1, result });
}

beforeEach(() => {
  sendRpcRequest.mockReset();
  endpoint.url = "https://node.example.org/rpc";
});

describe("TxTable inner-call revert mark", () => {
  it("marks only the successful row with a nested revert, and traces only successful rows", async () => {
    sendRpcRequest.mockImplementation((request: { params: [string] }) => traceFor(request.params[0]));
    renderWithProviders(<TxTable txs={rows} ownerAddress={FROM} onNavigate={vi.fn()} />);

    await waitFor(() => expect(screen.getByLabelText(AMBER)).toBeInTheDocument());
    expect(screen.getAllByLabelText(AMBER)).toHaveLength(1);
    expect(screen.getByLabelText("Failed")).toBeInTheDocument();
    const tracedHashes = sendRpcRequest.mock.calls.map((call) => call[0].params[0]);
    expect(tracedHashes.sort()).toEqual([CLEAN_HASH, OK_HASH].sort());
  });

  it("shows no trace mark and no error when the node refuses debug", async () => {
    sendRpcRequest.mockRejectedValue(new RpcHttpError(403, "RPC request failed: Forbidden"));
    renderWithProviders(<TxTable txs={rows.slice(0, 2)} ownerAddress={FROM} onNavigate={vi.fn()} />);

    await waitFor(() => expect(sendRpcRequest).toHaveBeenCalled());
    expect(screen.queryByLabelText(AMBER)).not.toBeInTheDocument();
    expect(screen.queryByText(/error|forbidden/i)).not.toBeInTheDocument();
  });

  it("does not trace when the endpoint is the shared demo key", () => {
    endpoint.url = "https://one.valve.city/rpc/vk_demo/evm/369";
    renderWithProviders(<TxTable txs={rows} ownerAddress={FROM} onNavigate={vi.fn()} />);
    expect(sendRpcRequest).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(AMBER)).not.toBeInTheDocument();
  });

  it("does not trace when no node is set for the chain", () => {
    endpoint.url = null;
    renderWithProviders(<TxTable txs={rows} ownerAddress={FROM} onNavigate={vi.fn()} />);
    expect(sendRpcRequest).not.toHaveBeenCalled();
  });
});
