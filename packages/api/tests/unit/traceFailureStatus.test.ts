/**
 * Unit tests for the status a trace route answers when it has no call tree.
 *
 * The contract: a spent budget is a 503 (busy, retry later), a node with debug
 * on that failed is a 500, and a node without debug is a 503.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { traceFailureStatus } from "../../src/services/tracer/traceFailure.js";

describe("traceFailureStatus", () => {
  it("answers 503 when the upstream budget is spent", () => {
    assert.equal(
      traceFailureStatus({ trace: null, error: "busy", debugAvailable: true, busy: true }),
      503,
    );
  });

  it("answers 500 when debug is available but the trace failed", () => {
    assert.equal(
      traceFailureStatus({ trace: null, error: "RPC error: boom", debugAvailable: true }),
      500,
    );
  });

  it("answers 503 when the node has no debug namespace", () => {
    assert.equal(
      traceFailureStatus({ trace: null, error: "unavailable", debugAvailable: false }),
      503,
    );
  });
});
