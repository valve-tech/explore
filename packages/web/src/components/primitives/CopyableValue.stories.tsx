import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyableValue } from "./CopyableValue";
import { Variant, EdgeFrame } from "../../storybook/Variant";
import { hashOf } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/CopyableValue" };
export default meta;

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Shortened, whole, and not interactive">
        <div className="flex flex-col items-start gap-tight font-mono text-xs theme-text">
          <CopyableValue value={hashOf(1)}>{hashOf(1).slice(0, 10)}…</CopyableValue>
          <CopyableValue value="42" />
          <CopyableValue value="42" interactive={false} />
        </div>
      </Variant>
      <Variant label="A full hash in a 160px box">
        <div className="w-40 card p-2 font-mono text-xs theme-text">
          <CopyableValue value={hashOf(1)} />
        </div>
      </Variant>
    </>
  ),
};

/** Hover each value: the full hash must stay on screen. */
export const TooltipAtEachEdge: StoryObj = {
  render: () => (
    <EdgeFrame
      trigger={() => (
        <span className="font-mono text-xs theme-text">
          <CopyableValue value={hashOf(1)}>{hashOf(1).slice(0, 10)}…</CopyableValue>
        </span>
      )}
    />
  ),
};
