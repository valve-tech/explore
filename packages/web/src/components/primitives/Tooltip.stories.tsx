import type { Meta, StoryObj } from "@storybook/react-vite";
import { Tooltip } from "./Tooltip";
import { EdgeFrame } from "../../storybook/Variant";
import { LONG_SIGNATURE, hashOf } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/Tooltip" };
export default meta;

const LABELS = [
  "Copy",
  "This address appears only inside the call trace: an internal call, an argument or a return value.",
  LONG_SIGNATURE,
  hashOf(3),
];

function Trigger({ label, side }: { label: string; side: "top" | "bottom" }) {
  return (
    <Tooltip label={label} side={side}>
      <button type="button" className="text-xs px-2 py-1 font-mono theme-tertiary-bg theme-text-secondary">
        hover
      </button>
    </Tooltip>
  );
}

/** Short and long labels, with and without a break point, at each edge. */
export const TopSideAtEachEdge: StoryObj = {
  render: () => <EdgeFrame trigger={(index) => <Trigger label={LABELS[index % LABELS.length]!} side="top" />} />,
};

export const BottomSideAtEachEdge: StoryObj = {
  render: () => <EdgeFrame trigger={(index) => <Trigger label={LABELS[index % LABELS.length]!} side="bottom" />} />,
};
