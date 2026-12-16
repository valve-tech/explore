import { describe, expect, it } from "vitest";
import { methodLabel } from "../TxTable";

describe("methodLabel", () => {
  it("adds call parentheses to a bare name", () => {
    expect(methodLabel("transfer")).toBe("transfer()");
  });

  it("leaves a full signature alone", () => {
    expect(methodLabel("multicall(uint256,bytes[])")).toBe("multicall(uint256,bytes[])");
  });
});
