import { describe, it, expect, beforeEach, vi } from "vitest";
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

import {
  canTraceChain,
  canTraceOnEndpoint,
  createConcurrencyLimit,
  createTraceGate,
  fetchInnerRevert,
  hasInnerRevert,
  TraceRefusedError,
} from "../lib/byoInnerCalls";

const HASH = "0xd515ef07d4308c389b05fe13c55ac1ebe3270bd8bbf4470b0a134a1766fe3c81";
const CHAIN = 369;

beforeEach(() => {
  sendRpcRequest.mockReset();
  endpoint.url = null;
});

describe("canTraceOnEndpoint", () => {
  it("refuses when no endpoint is set", () => {
    expect(canTraceOnEndpoint({ endpoint: null })).toBe(false);
  });

  it("refuses the shared demo key", () => {
    expect(canTraceOnEndpoint({ endpoint: "https://one.valve.city/rpc/vk_demo/evm/369" })).toBe(false);
  });

  it("allows a user's own node and a provider key", () => {
    expect(canTraceOnEndpoint({ endpoint: "https://node.example.org/rpc" })).toBe(true);
    expect(canTraceOnEndpoint({ endpoint: "https://one.valve.city/rpc/vk_Et-abc/evm/369" })).toBe(true);
  });
});

describe("canTraceChain", () => {
  it("is false when the chain is not overridden", () => {
    expect(canTraceChain(CHAIN)).toBe(false);
  });

  it("is true for an overridden chain on a non-demo endpoint", () => {
    endpoint.url = "https://node.example.org/rpc";
    expect(canTraceChain(CHAIN)).toBe(true);
  });

  it("is false for an overridden chain on the demo key", () => {
    endpoint.url = "https://one.valve.city/rpc/vk_demo/evm/369";
    expect(canTraceChain(CHAIN)).toBe(false);
  });
});

describe("hasInnerRevert", () => {
  it("is false when the top frame has no calls field", () => {
    expect(hasInnerRevert({})).toBe(false);
    expect(hasInnerRevert(null)).toBe(false);
  });

  it("ignores an error on the top frame itself", () => {
    expect(hasInnerRevert({ error: "execution reverted", calls: [{}] })).toBe(false);
  });

  it("finds an error on a direct child", () => {
    expect(hasInnerRevert({ calls: [{ error: "execution reverted" }] })).toBe(true);
  });

  it("finds an error at depth 2 and deeper", () => {
    expect(hasInnerRevert({ calls: [{ calls: [{ error: "out of gas" }] }] })).toBe(true);
    expect(hasInnerRevert({ calls: [{ calls: [{ calls: [{ error: "x" }] }] }] })).toBe(true);
  });

  it("is false when every nested call succeeds", () => {
    expect(hasInnerRevert({ calls: [{ calls: [{}] }, {}] })).toBe(false);
  });
});

describe("createConcurrencyLimit", () => {
  it("never runs more tasks at once than the limit", async () => {
    const limit = createConcurrencyLimit(2);
    let active = 0;
    let peak = 0;
    const task = async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return "done";
    };
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => limit(task)));
    expect(peak).toBe(2);
    expect(results).toEqual(["done", "done", "done", "done", "done"]);
  });

  it("passes a task's rejection to its caller", async () => {
    const limit = createConcurrencyLimit(1);
    await expect(limit(() => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
  });
});

describe("fetchInnerRevert", () => {
  it("asks the node for the callTracer and reads inner reverts", async () => {
    sendRpcRequest.mockResolvedValue({
      jsonrpc: "2.0",
      id: 1,
      result: { calls: [{ calls: [{ error: "execution reverted" }] }] },
    });
    const gate = createTraceGate();
    await expect(fetchInnerRevert({ chainId: CHAIN, hash: HASH, gate })).resolves.toBe(true);
    expect(sendRpcRequest).toHaveBeenCalledWith(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "debug_traceTransaction",
        params: [HASH, { tracer: "callTracer" }],
      },
      CHAIN,
    );
  });

  it("resolves false for a clean trace", async () => {
    sendRpcRequest.mockResolvedValue({ jsonrpc: "2.0", id: 1, result: { calls: [{}] } });
    await expect(
      fetchInnerRevert({ chainId: CHAIN, hash: HASH, gate: createTraceGate() }),
    ).resolves.toBe(false);
  });

  it("closes the gate on a 403 and skips the rest of the page without a request", async () => {
    sendRpcRequest.mockRejectedValueOnce(new RpcHttpError(403, "RPC request failed: Forbidden"));
    const gate = createTraceGate();
    await expect(fetchInnerRevert({ chainId: CHAIN, hash: HASH, gate })).rejects.toThrow();
    expect(gate.isRefused()).toBe(true);

    sendRpcRequest.mockClear();
    await expect(
      fetchInnerRevert({ chainId: CHAIN, hash: `${HASH.slice(0, -1)}0`, gate }),
    ).rejects.toBeInstanceOf(TraceRefusedError);
    expect(sendRpcRequest).not.toHaveBeenCalled();
  });

  it("closes the gate on JSON-RPC method not found", async () => {
    sendRpcRequest.mockResolvedValueOnce({
      jsonrpc: "2.0",
      id: 1,
      error: { code: -32601, message: "the method debug_traceTransaction does not exist" },
    });
    const gate = createTraceGate();
    await expect(fetchInnerRevert({ chainId: CHAIN, hash: HASH, gate })).rejects.toThrow();
    expect(gate.isRefused()).toBe(true);
  });

  it("does not close the gate on a transient server error", async () => {
    sendRpcRequest.mockRejectedValueOnce(new RpcHttpError(500, "RPC request failed: Server Error"));
    const gate = createTraceGate();
    await expect(fetchInnerRevert({ chainId: CHAIN, hash: HASH, gate })).rejects.toThrow();
    expect(gate.isRefused()).toBe(false);
  });

  it("treats an empty trace result as a failure, not a clean trace", async () => {
    sendRpcRequest.mockResolvedValue({ jsonrpc: "2.0", id: 1, result: null });
    await expect(
      fetchInnerRevert({ chainId: CHAIN, hash: HASH, gate: createTraceGate() }),
    ).rejects.toThrow("The node returned no trace");
  });
});
