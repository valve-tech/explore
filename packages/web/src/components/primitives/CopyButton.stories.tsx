import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyButton } from "./CopyButton";
import { Variant, EdgeFrame } from "../../storybook/Variant";
import { OWNER } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/CopyButton" };
export default meta;

export const Variants: StoryObj = {
  render: () => (
    <Variant label="Default, small, and beside a value">
      <div className="flex items-center gap-row">
        <CopyButton value={OWNER} />
        <CopyButton value={OWNER} size={16} />
        <span className="flex items-center gap-tight font-mono text-xs theme-text-secondary">
          {OWNER.slice(0, 10)}…
          <CopyButton value={OWNER} title="Copy the address" />
        </span>
      </div>
    </Variant>
  ),
};

export const TooltipAtEachEdge: StoryObj = {
  render: () => <EdgeFrame trigger={() => <CopyButton value={OWNER} title="Copy the address" />} />,
};
