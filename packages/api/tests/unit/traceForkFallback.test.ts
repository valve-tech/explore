/**
 * Unit tests for the TRACE_FORK_FALLBACK gate.
 *
 * Production refuses the debug routes to the public, and a public call that
 * reaches the Anvil fork starts an uncapped Foundry process. The contract under
 * test: with the setting off, `traceViaAnvilFork` returns null and never calls
 * `forkManager.createFork`, so every trace caller (traceTransaction,
 * traceSkeleton, traceOpcodes, opcodeDetail) reports its unavailable result.
 */

import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  parseTraceForkFallback,
} from "../../src/config/traceForkFallback.js";
import { traceViaAnvilFork } from "../../src/services/tracer/anvilFallback.js";
import { forkManager } from "../../src/services/forkManager.js";
import { getRpcClient } from "../../src/services/chains/clients.js";
import { DEFAULT_CHAIN_ID } from "../../src/services/chains/registry.js";

const HASH = "0x6623746F47780374BEF46E4B5A1F35F4404CEABF42B4E435109E2F8547FB484D";
const TRACER_CONFIG = { tracer: "callTracer", tracerConfig: { withLog: false } };

describe("parseTraceForkFallback", () => {
  it("defaults to on when unset or empty", () => {
    assert.equal(parseTraceForkFallback(undefined), "on");
    assert.equal(parseTraceForkFallback(""), "on");
  });

  it("accepts on and off in any letter case, ignoring spaces", () => {
    assert.equal(parseTraceForkFallback("on"), "on");
    assert.equal(parseTraceForkFallback(" OFF "), "off");
  });

  it("throws on any other value, so a typo fails at startup", () => {
    assert.throws(() => parseTraceForkFallback("false"), /must be "on" or "off"/);
    assert.throws(() => parseTraceForkFallback("0"), /must be "on" or "off"/);
  });
});

describe("traceViaAnvilFork fork gate", () => {
  let forkCalls: number;
  const originalCreateFork = forkManager.createFork;
  const client = getRpcClient(DEFAULT_CHAIN_ID);
  const originalGetTransaction = client.getTransaction;

  beforeEach(() => {
    forkCalls = 0;
    // A mined transaction, so the only thing left between the call and a fork is the gate.
    client.getTransaction = (async () => ({
      blockNumber: 1n,
      from: "0x0000000000000000000000000000000000000001",
      to: "0x0000000000000000000000000000000000000002",
      input: "0x",
      gas: 21000n,
      value: 0n,
    })) as unknown as typeof client.getTransaction;
    forkManager.createFork = (async () => {
      forkCalls += 1;
      throw new Error("fork stubbed");
    }) as typeof forkManager.createFork;
  });

  afterEach(() => {
    client.getTransaction = originalGetTransaction;
    forkManager.createFork = originalCreateFork;
  });

  it("with the setting on, reaches the fork (control for the test below)", async () => {
    const result = await traceViaAnvilFork(HASH, TRACER_CONFIG, "on");
    assert.equal(result, null);
    assert.equal(forkCalls, 1);
  });

  it("with the setting off, returns null and never calls createFork", async () => {
    const result = await traceViaAnvilFork(HASH, TRACER_CONFIG, "off");
    assert.equal(result, null);
    assert.equal(forkCalls, 0);
  });
});
