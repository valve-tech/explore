import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { encodeErrorResult, parseAbi, type Abi, type Hex } from "viem";
import {
  createRevertLookup,
  MAX_REASON_CHARACTERS,
  MAX_REVERT_DATA_BYTES,
  MAX_SIGNATURE_CANDIDATES,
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

/** Deps that answer nothing, and count how often each source is asked. */
function silentDeps(): RevertLookupDeps & { abiCalls: number; signatureCalls: number } {
  const deps = {
    abiCalls: 0,
    signatureCalls: 0,
    fetchAbi: async (): Promise<Abi | null> => {
      deps.abiCalls += 1;
      return null;
    },
    lookupSignatures: async (): Promise<string[]> => {
      deps.signatureCalls += 1;
      return [];
    },
  };
  return deps;
}

function lookupFrom(deps: RevertLookupDeps): RevertLookup {
  return createRevertLookup(deps);
}

const noLookup = lookupFrom(silentDeps());

describe("revertReasonOf, built-in errors", () => {
  it("reads the message of a require", async () => {
    const message = "PulseXRouter: INSUFFICIENT_OUTPUT_AMOUNT";
    const output = encodeErrorResult({ abi: standard, errorName: "Error", args: [message] });
    assert.equal(await revertReasonOf({ error, output }, noLookup), message);
  });

  it("names a panic by its code", async () => {
    const output = encodeErrorResult({ abi: standard, errorName: "Panic", args: [17n] });
    assert.equal(await revertReasonOf({ error, output }, noLookup), "Panic(0x11)");
  });

  it("uses the node's words when the call returned no data", async () => {
    assert.equal(await revertReasonOf({ error: "out of gas" }, noLookup), "out of gas");
  });

  it("is null for a bare revert and for a call that succeeded", async () => {
    assert.equal(await revertReasonOf({ error, output: "0x" }, noLookup), null);
    assert.equal(await revertReasonOf({ output: "0x08c379a0" }, noLookup), null);
  });
});

describe("revertReasonOf, custom errors", () => {
  it("decodes a custom error with the verified ABI of the callee", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async (address) => {
      deps.abiCalls += 1;
      return address === token ? erc20 : null;
    };
    const frame = { error, output: insufficient, to: token };
    assert.equal(await revertReasonOf(frame, lookupFrom(deps)), named);
    assert.equal(deps.signatureCalls, 0, "the signature registry is asked only when the ABI misses");
  });

  it("decodes a custom error from its registered signature when no ABI is verified", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => [signature];
    const frame = { error, output: insufficient, to: token };
    assert.equal(await revertReasonOf(frame, lookupFrom(deps)), named);
  });

  it("takes the first registered signature that decodes the data", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => [
      "not a signature(",
      "transfer(address,uint256)",
      signature,
    ];
    const frame = { error, output: insufficient, to: token };
    assert.equal(await revertReasonOf(frame, lookupFrom(deps)), named);
  });

  it("gives the selector when neither the ABI nor a signature decodes it", async () => {
    const output = `${selector}${"0".repeat(192)}`;
    assert.equal(
      await revertReasonOf({ error, output, to: token }, noLookup),
      "custom error 0xe450d38c",
    );
  });
});

describe("revertReasonOf, limits", () => {
  it("does not decode revert data over the size limit, and makes no lookup", async () => {
    const deps = silentDeps();
    deps.fetchAbi = async () => {
      deps.abiCalls += 1;
      return erc20;
    };
    deps.lookupSignatures = async () => {
      deps.signatureCalls += 1;
      return [signature];
    };
    const oversize = `${selector}${"00".repeat(MAX_REVERT_DATA_BYTES + 1 - 4)}` as Hex;
    const frame = { error, output: oversize, to: token };
    assert.equal(await revertReasonOf(frame, lookupFrom(deps)), "custom error 0xe450d38c");
    assert.equal(deps.abiCalls, 0);
    assert.equal(deps.signatureCalls, 0);
  });

  it("tries only the first candidates of a selector", async () => {
    const wrong = Array.from({ length: MAX_SIGNATURE_CANDIDATES }, (_, index) => `wrong${index}(uint256)`);
    const beyond = [...wrong, signature];
    const reasonFor = (candidates: string[]) =>
      revertReasonOf({ error, output: insufficient, to: token }, lookupFrom({ ...silentDeps(), lookupSignatures: async () => candidates }));
    assert.equal(await reasonFor(beyond), "custom error 0xe450d38c");
    assert.equal(await reasonFor([...wrong.slice(1), signature]), named);
  });

  it("trims a long Error(string) message and marks the cut", async () => {
    const message = "x".repeat(MAX_REASON_CHARACTERS * 2);
    const output = encodeErrorResult({ abi: standard, errorName: "Error", args: [message] });
    const reason = await revertReasonOf({ error, output }, noLookup);
    assert.equal(reason?.length, MAX_REASON_CHARACTERS);
    assert.equal(reason?.endsWith("…"), true);
    assert.equal(reason?.startsWith("xxx"), true);
  });
});

describe("revertReasonsByFrame", () => {
  it("asks each source once for a trace of many identical reverts", async () => {
    const deps = silentDeps();
    deps.lookupSignatures = async () => {
      deps.signatureCalls += 1;
      return [signature];
    };
    const reverted: CallFrame = { error, output: insufficient, to: token };
    const root: CallFrame = { calls: Array.from({ length: 50 }, () => ({ ...reverted })) };
    const reasons = await revertReasonsByFrame(root, lookupFrom(deps));
    for (const child of root.calls ?? []) {
      assert.equal(reasons.get(child), named);
    }
    assert.equal(deps.abiCalls, 1);
    assert.equal(deps.signatureCalls, 1);
  });

  it("keys the ABI lookup by chain, so one address on two chains is two lookups", async () => {
    const deps = silentDeps();
    const lookup = lookupFrom(deps);
    await runWithChain(1, () => lookup.abiFor(token));
    await runWithChain(1, () => lookup.abiFor(token));
    await runWithChain(369, () => lookup.abiFor(token));
    assert.equal(deps.abiCalls, 2);
  });

  it("includes the root, which is the transaction's own reason", async () => {
    const root: CallFrame = { error, output: insufficient, to: token };
    const reasons = await revertReasonsByFrame(root, lookupFrom(silentDeps()));
    assert.equal(reasons.get(root), "custom error 0xe450d38c");
  });
});
