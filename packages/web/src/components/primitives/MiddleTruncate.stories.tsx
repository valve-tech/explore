import type { Meta, StoryObj } from "@storybook/react-vite";
import { MiddleTruncate } from "./MiddleTruncate";
import { Variant } from "../../storybook/Variant";
import { OWNER, hashOf } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/MiddleTruncate" };
export default meta;

const WIDTHS = ["w-16", "w-32", "w-64", "w-full"];

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="A hash in boxes of 64px, 128px, 256px, and full width">
        <div className="flex flex-col gap-tight font-mono text-xs theme-text">
          {WIDTHS.map((width) => (
            <div key={width} className={`${width} card p-2 min-w-0`}>
              <MiddleTruncate value={hashOf(1)} />
            </div>
          ))}
        </div>
      </Variant>
      <Variant label="Phone clip in a flex row">
        <div className="card p-2 flex items-center gap-inline min-w-0 font-mono text-xs theme-text">
          <span className="shrink-0 theme-text-muted">From</span>
          <span className="min-w-0"><MiddleTruncate value={OWNER} phone="clip" copyable={false} /></span>
          <span className="shrink-0 theme-text-muted">nonce 12</span>
        </div>
      </Variant>
      <Variant label="Shorter than the tail, empty, and a long tail">
        <div className="flex flex-col gap-tight font-mono text-xs theme-text">
          <MiddleTruncate value="0x1" />
          <MiddleTruncate value="" />
          <div className="w-32 card p-2"><MiddleTruncate value={OWNER} tailChars={12} /></div>
        </div>
      </Variant>
      <Variant label="Inside a link, not copyable">
        <a href="#" className="font-mono text-xs theme-accent inline-block w-40">
          <MiddleTruncate value={OWNER} copyable={false} />
        </a>
      </Variant>
    </>
  ),
};
