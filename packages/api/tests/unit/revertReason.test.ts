import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { encodeErrorResult, parseAbi, type Hex } from "viem";
import {
  MAX_CUSTOM_ERROR_DECODES_PER_TRACE,
  MAX_DISTINCT_LOOKUPS_PER_TRACE,
  MAX_REASON_CHARACTERS,
  MAX_REVERT_DATA_BYTES,
  MAX_SIGNATURE_CANDIDATES,
  prefetchRevertLookup,
  revertReasonOf,
  revertReasonsByFrame,
  type RevertLookup,
  type RevertLookupDeps,
} from "../../src/services/explorer/internalTransactions/revertReason.js";
import { runWithChain } from "../../src/services/chains/context.js";
import type { CallFrame } from "../../src/services/tracer.js";

const error = "execution reverted";
const standard = parseAbi(["error Error(string)", "error Panic(uint256)"]);
const erc20 = parseAbi([
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
]);
const token = "0x2222222222222222222222222222222222222222";
const holder = "0x1111111111111111111111111111111111111111";
const selector = "0xe450d38c";
const signature = "ERC20InsufficientBalance(address,uint256,uint256)";
const insufficient = encodeErrorResult({
  abi: erc20,
  errorName: "ERC20InsufficientBalance",
  args: [holder, 5n, 10n],
});
const named = `ERC20InsufficientBalance(${holder}, 5, 10)`;

interface CountingDeps extends RevertLookupDeps {
  abiCalls: number;
  signatureCalls: number;
}

/** Deps that answer nothing, and count how often each source is asked. */
function silentDeps(): CountingDeps {
  const deps: CountingDeps = {
    abiCalls: 0,
    signatureCalls: 0,
    fetchAbi: async () => {
      deps.abiCalls += 1;
      return null;
    },
    lookupSignatures: async () => {
      deps.signatureCalls += 1;
      return {};
    },
  };
  return deps;
}

/** A lookup resolved from the calls in `frames`. */
function lookupOf(frames: CallFrame[], deps: RevertLookupDeps): Promise<RevertLookup> {
  return prefetchRevertLookup({ calls: frames } as CallFrame, deps);
}

/** A failed call to `address` with the given revert data. */
function revertedAt(address: string, output: string): CallFrame {
  return { error, output, to: address } as CallFrame;
}

/** The selector every frame of this function uses, padded to the given length in bytes. */
function paddedCustomError(sel: string, bytes: number): Hex {
  return `${sel}${"00".repeat(bytes - 4)}` as Hex;
}

const emptyLookup = lookupOf([], silentDeps());

describe("revertReasonOf, built-in errors", () => {
  it("reads the message of a require", async () => {
    const message = "PulseXRouter: INSUFFICIENT_OUTPUT_AMOUNT";
    const output = encodeErrorResult({ abi: standard, errorName: "Error", args: [message] });
    assert.equal(revertReasonOf({ error, output }, await emptyLookup), message);
  });

  it("names a panic by its code", async () => {
    const output = encodeErrorResult({ abi: standard, errorName: "Panic", args: [17n] });
    assert.equal(revertReasonOf({ error, output }, await emptyLookup), "Panic(0x11)");
  });

  it("uses the node's words when the call returned no data", async () => {
    assert.equal(revertReasonOf({ error: "out of gas" }, await emptyLookup), "out of gas");
  });

  it("is null for a bare revert and for a call that succeeded", async () => {
    assert.equal(revertReasonOf({ error, output: "0x" }, await emptyLookup), null);
    assert.equal(revertReasonOf({ output: "0x08c379a0" }, await emptyLookup), null);
  });
});

describe("revertReasonOf, custom errors", () => {
  it("decodes a custom error with the verified ABI of the callee", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async (address) => (address === token ? erc20 : null);
    const frame = revertedAt(token, insufficient);
    assert.equal(revertReasonOf(frame, await lookupOf([frame], deps)), named);
  });

  it("decodes a custom error from its registered signature when no ABI is verified", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => ({ [selector]: [signature] });
    const frame = revertedAt(token, insufficient);
    assert.equal(revertReasonOf(frame, await lookupOf([frame], deps)), named);
  });

  it("takes the first registered signature that decodes the data", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => ({
      [selector]: ["not a signature(", "transfer(address,uint256)", signature],
    });
    const frame = revertedAt(token, insufficient);
    assert.equal(revertReasonOf(frame, await lookupOf([frame], deps)), named);
  });

  it("gives the selector when neither the ABI nor a signature decodes it", async () => {
    const frame = revertedAt(token, `${selector}${"0".repeat(192)}`);
    assert.equal(revertReasonOf(frame, await emptyLookup), "custom error 0xe450d38c");
  });
});

describe("revertReasonOf, limits", () => {
  it("does not decode revert data over the size limit, and makes no lookup for it", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async () => erc20;
    deps.lookupSignatures = async () => ({ [selector]: [signature] });
    const frame = revertedAt(token, paddedCustomError(selector, MAX_REVERT_DATA_BYTES + 1));
    const lookup = await lookupOf([frame], deps);
    assert.equal(revertReasonOf(frame, lookup), "custom error 0xe450d38c");
    assert.equal(deps.abiCalls, 0);
    assert.equal(deps.signatureCalls, 0);
  });

  it("tries only the first candidates of a selector", async () => {
    const wrong = Array.from({ length: MAX_SIGNATURE_CANDIDATES }, (_, index) => `wrong${index}(uint256)`);
    const frame = revertedAt(token, insufficient);
    const reasonWith = async (candidates: string[]) => {
      const deps = silentDeps();
      deps.lookupSignatures = async () => ({ [selector]: candidates });
      return revertReasonOf(frame, await lookupOf([frame], deps));
    };
    assert.equal(await reasonWith([...wrong, signature]), "custom error 0xe450d38c");
    assert.equal(await reasonWith([...wrong.slice(1), signature]), named);
  });

  it("trims a long Error(string) message and marks the cut", async () => {
    const message = "x".repeat(MAX_REASON_CHARACTERS * 2);
    const output = encodeErrorResult({ abi: standard, errorName: "Error", args: [message] });
    const reason = revertReasonOf({ error, output }, await emptyLookup);
    assert.equal(reason?.length, MAX_REASON_CHARACTERS);
    assert.equal(reason?.endsWith("…"), true);
    assert.equal(reason?.startsWith("xxx"), true);
  });

  it("gives the bare selector past the per-trace lookup budget", async () => {
    // Each frame has its own address and selector: two keys per frame.
    const frames = Array.from({ length: 25 }, (_, index) => {
      const address = `0x${(index + 1).toString(16).padStart(40, "a")}`;
      const sel = (0x10000000 + index).toString(16);
      return revertedAt(address, `0x${sel}${"0".repeat(192)}`);
    });
    const deps = silentDeps();
    deps.lookupSignatures = async (selectors) => {
      deps.signatureCalls += selectors.length;
      return {};
    };
    const lookup = await lookupOf(frames, deps);
    assert.equal(deps.abiCalls + deps.signatureCalls, MAX_DISTINCT_LOOKUPS_PER_TRACE);
    const last = frames[24]!;
    assert.equal(revertReasonOf(last, lookup), `custom error 0x${(0x10000000 + 24).toString(16)}`);
  });
});

describe("revertReasonOf, nested arrays and reason length", () => {
  const nestedAbi = parseAbi(["error Nested(uint256[][] values)"]);
  const blobAbi = parseAbi(["error Blobs(bytes[] items)"]);
  const flatAbi = parseAbi(["error Flat(uint256[] values)"]);

  it("falls back to the selector for an ABI error with a nested dynamic array", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async () => nestedAbi;
    const output = encodeErrorResult({ abi: nestedAbi, errorName: "Nested", args: [[[1n], [2n]]] });
    const frame = revertedAt(token, output);
    const reason = revertReasonOf(frame, await lookupOf([frame], deps));
    assert.equal(reason, `custom error ${output.slice(0, 10)}`);
  });

  it("falls back to the selector for an ABI error with an array of bytes", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async () => blobAbi;
    const output = encodeErrorResult({ abi: blobAbi, errorName: "Blobs", args: [["0x01"]] });
    const frame = revertedAt(token, output);
    assert.equal(
      revertReasonOf(frame, await lookupOf([frame], deps)),
      `custom error ${output.slice(0, 10)}`,
    );
  });

  it("refuses a nested signature from the registry", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => ({ [selector]: ["Nested(uint256[][])"] });
    const output = encodeErrorResult({ abi: nestedAbi, errorName: "Nested", args: [[[1n], [2n]]] });
    const frame = revertedAt(token, output);
    assert.equal(
      revertReasonOf(frame, await lookupOf([frame], deps)),
      `custom error ${output.slice(0, 10)}`,
    );
  });

  it("still decodes a one-level array of static values", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async () => flatAbi;
    const output = encodeErrorResult({ abi: flatAbi, errorName: "Flat", args: [[1n, 2n]] });
    const frame = revertedAt(token, output);
    assert.equal(revertReasonOf(frame, await lookupOf([frame], deps)), "Flat([1, 2])");
  });

  it("stops building a long argument list once the reason is full", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async () => flatAbi;
    // 100 words is about 3.2 KB, under the decode limit, and far past 512 characters.
    const values = Array.from({ length: 100 }, (_, index) => BigInt(index) * 10n ** 60n);
    const output = encodeErrorResult({ abi: flatAbi, errorName: "Flat", args: [values] });
    const frame = revertedAt(token, output);
    const reason = revertReasonOf(frame, await lookupOf([frame], deps));
    assert.equal(reason?.length, MAX_REASON_CHARACTERS);
    assert.equal(reason?.endsWith("…"), true);
  });
});

describe("revertReasonsByFrame, decode memo and budget", () => {
  /** A frame reverting with ERC20InsufficientBalance, where the amount varies by `index`. */
  function insufficientAt(index: number): CallFrame {
    const output = encodeErrorResult({
      abi: erc20,
      errorName: "ERC20InsufficientBalance",
      args: [holder, BigInt(index + 1), 10n],
    });
    return revertedAt(token, output);
  }

  function namedFor(index: number): string {
    return `ERC20InsufficientBalance(${holder}, ${index + 1}, 10)`;
  }

  it("decodes identical revert data once, so 60 identical reverts are all named", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => ({ [selector]: [signature] });
    const children = Array.from({ length: 60 }, () => insufficientAt(0));
    const root = { calls: children } as CallFrame;
    const reasons = revertReasonsByFrame(root, await lookupOf(children, deps));
    for (const child of children) {
      assert.equal(reasons.get(child), namedFor(0));
    }
  });

  it("gives the bare selector once a trace uses up its decode budget", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => ({ [selector]: [signature] });
    const children = Array.from({ length: MAX_CUSTOM_ERROR_DECODES_PER_TRACE + 1 }, (_, index) =>
      insufficientAt(index),
    );
    const root = { calls: children } as CallFrame;
    const reasons = revertReasonsByFrame(root, await lookupOf(children, deps));
    const last = MAX_CUSTOM_ERROR_DECODES_PER_TRACE - 1;
    assert.equal(reasons.get(children[last]!), namedFor(last));
    assert.equal(reasons.get(children[last + 1]!), "custom error 0xe450d38c");
  });
});

describe("revertReasonsByFrame", () => {
  it("asks each source once for a trace of many identical reverts", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async () => {
      deps.abiCalls += 1;
      return null;
    };
    deps.lookupSignatures = async () => {
      deps.signatureCalls += 1;
      return { [selector]: [signature] };
    };
    const children = Array.from({ length: 50 }, () => revertedAt(token, insufficient));
    const root = { calls: children } as CallFrame;
    const reasons = revertReasonsByFrame(root, await lookupOf(children, deps));
    for (const child of children) {
      assert.equal(reasons.get(child), named);
    }
    assert.equal(deps.abiCalls, 1);
    assert.equal(deps.signatureCalls, 1);
  });

  it("reads the ABI of the chain the trace ran on", async () => {
    const deps = silentDeps();
    const frame = revertedAt(token, insufficient);
    const lookup = await runWithChain(1, () => lookupOf([frame], deps));
    assert.equal(deps.abiCalls, 1);
    assert.equal(lookup.abiFor(token), null);
  });

  it("includes the root, which is the transaction's own reason", async () => {
    const root = revertedAt(token, insufficient) as CallFrame;
    const reasons = revertReasonsByFrame(root, await emptyLookup);
    assert.equal(reasons.get(root), "custom error 0xe450d38c");
  });
});
