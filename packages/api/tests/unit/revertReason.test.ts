import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { encodeErrorResult, parseAbi } from "viem";
import { revertReasonOf } from "../../src/services/explorer/internalTransactions/revertReason.js";

const error = "execution reverted";
const standard = parseAbi(["error Error(string)", "error Panic(uint256)"]);

describe("revertReasonOf", () => {
  it("reads the message of a require", () => {
    const message = "PulseXRouter: INSUFFICIENT_OUTPUT_AMOUNT";
    const output = encodeErrorResult({ abi: standard, errorName: "Error", args: [message] });
    assert.equal(revertReasonOf({ error, output }), message);
  });

  it("names a panic by its code", () => {
    const output = encodeErrorResult({ abi: standard, errorName: "Panic", args: [17n] });
    assert.equal(revertReasonOf({ error, output }), "Panic(0x11)");
  });

  it("gives the selector of a custom error", () => {
    assert.equal(revertReasonOf({ error, output: "0xe450d38c" + "0".repeat(192) }), "custom error 0xe450d38c");
  });

  it("uses the node's words when the call returned no data", () => {
    assert.equal(revertReasonOf({ error: "out of gas" }), "out of gas");
  });

  it("is null for a bare revert and for a call that succeeded", () => {
    assert.equal(revertReasonOf({ error, output: "0x" }), null);
    assert.equal(revertReasonOf({ output: "0x08c379a0" }), null);
  });
});
