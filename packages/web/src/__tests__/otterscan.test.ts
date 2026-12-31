import { describe, it, expect } from "vitest";
import { CHAINS } from "../lib/chains";
import { otterscanUrl } from "../lib/otterscan";

/** Unit tests for the Otterscan link helper. Pins each chain's site and the entity paths. */
describe("otterscanUrl", () => {
  it("gives every registered chain its own Otterscan site", () => {
    for (const chain of CHAINS) {
      expect(chain.otterscanBaseUrl).toBe(`https://evm-${chain.id}-otter.valve.city`);
    }
  });

  it("builds the tx, address, and block paths on the chain's site", () => {
    expect(otterscanUrl(369, "tx", "0xabc")).toBe("https://evm-369-otter.valve.city/tx/0xabc");
    expect(otterscanUrl(1, "address", "0x12")).toBe("https://evm-1-otter.valve.city/address/0x12");
    expect(otterscanUrl(11155111, "block", "12345")).toBe(
      "https://evm-11155111-otter.valve.city/block/12345",
    );
  });

  it("returns undefined for a chain with no Otterscan site", () => {
    expect(otterscanUrl(8453, "tx", "0xabc")).toBeUndefined();
  });

  it("encodes a value that would change the path", () => {
    expect(otterscanUrl(1, "address", "a/b?c")).toBe(
      "https://evm-1-otter.valve.city/address/a%2Fb%3Fc",
    );
  });
});
