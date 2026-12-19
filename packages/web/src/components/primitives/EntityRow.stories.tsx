import type { Meta, StoryObj } from "@storybook/react-vite";
import EntityRow from "./EntityRow";
import { MiddleTruncate } from "./MiddleTruncate";
import { Variant } from "../../storybook/Variant";
import { hashOf } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/EntityRow" };
export default meta;

const art = <span className="block w-6 h-6 theme-accent-bg" />;

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Plain, with a share fill and a link">
        <div className="flex flex-col gap-px">
          <EntityRow art={art} main="PulseChain" sub="22.2M / 30M gas" right="142 txs" rightSub="2s ago" share={0.74} href="/eip155/369" />
          <EntityRow art={art} main="Ethereum" sub="11.9M / 36M gas" right="87 txs" rightSub="9s ago" share={0.33} />
        </div>
      </Variant>
      <Variant label="No art, no right column">
        <EntityRow main="Sepolia" sub="no activity" />
      </Variant>
      <Variant label="Warning tone">
        <EntityRow art={art} main="PulseChain Testnet v4" sub="node did not answer" tone="warn" />
      </Variant>
      <Variant label="A hash on the left, long values on the right">
        <EntityRow
          art={art}
          main={<MiddleTruncate value={hashOf(2)} copyable={false} />}
          sub={hashOf(3)}
          right="123,456,789,012.123456 PLS"
          rightSub="#24,371,902"
        />
      </Variant>
      <Variant label="Long text on both sides">
        <EntityRow
          art={art}
          main="A chain whose registered name is far longer than any row can hold on one line"
          sub="its qualifier is also far longer than the row, and has to clip"
          right="1,284,551 transactions"
          rightSub="a long right qualifier"
        />
      </Variant>
      <Variant label="Share of zero, above one, and not a number">
        <div className="flex flex-col gap-px">
          <EntityRow main="Zero" sub="share 0" share={0} />
          <EntityRow main="Above one" sub="share 4" share={4} />
          <EntityRow main="Not a number" sub="share 0 / 0" share={Number.NaN} />
        </div>
      </Variant>
    </>
  ),
};
