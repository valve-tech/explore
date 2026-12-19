import type { Meta, StoryObj } from "@storybook/react-vite";
import { StatusBadge } from "./StatusBadge";
import { Variant } from "../../storybook/Variant";

const meta: Meta = { title: "Primitives/StatusBadge" };
export default meta;

const SIZES = ["sm", "md", "lg"] as const;

export const Variants: StoryObj = {
  render: () => (
    <>
      {SIZES.map((size) => (
        <Variant key={size} label={`Size ${size}`}>
          <div className="flex flex-wrap items-center gap-inline">
            <StatusBadge success size={size} />
            <StatusBadge success={false} size={size} />
            <StatusBadge success pending size={size} />
          </div>
        </Variant>
      ))}
    </>
  ),
};
