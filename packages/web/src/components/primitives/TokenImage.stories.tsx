import type { Meta, StoryObj } from "@storybook/react-vite";
import { TokenImage } from "./TokenImage";
import { Variant } from "../../storybook/Variant";
import { COUNTERPARTY } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/TokenImage" };
export default meta;

const SIZES = [12, 20, 32, 64];

/**
 * Stories run offline, so the image host never answers and each token shows
 * its fallback. The loaded image is not covered here.
 */
export const Fallbacks: StoryObj = {
  render: () => (
    <>
      <Variant label="Image refused, with a symbol, at 12, 20, 32, and 64px">
        <div className="flex items-end gap-inline">
          {SIZES.map((size) => (
            <TokenImage key={size} address={COUNTERPARTY} symbol="WPLS" size={size} />
          ))}
        </div>
      </Variant>
      <Variant label="No address: lower case, no symbol, blank symbol, and a symbol that starts with an emoji">
        <div className="flex items-end gap-inline">
          <TokenImage address="" symbol="hex" size={32} />
          <TokenImage address="" size={32} />
          <TokenImage address="" symbol="   " size={32} />
          <TokenImage address="" symbol="🚀MOON" size={32} />
        </div>
      </Variant>
      <Variant label="In a row of text">
        <span className="inline-flex items-center gap-tight text-sm theme-text">
          <TokenImage address="" symbol="WPLS" /> Wrapped Pulse
        </span>
      </Variant>
    </>
  ),
};
