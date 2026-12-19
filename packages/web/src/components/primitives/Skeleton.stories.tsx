import type { Meta, StoryObj } from "@storybook/react-vite";
import { Skeleton } from "./Skeleton";
import { Variant } from "../../storybook/Variant";

const meta: Meta = { title: "Primitives/Skeleton" };
export default meta;

const BACKGROUNDS = ["theme-card-bg", "theme-secondary-bg", "theme-tertiary-bg"];

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="On the page background">
        <Skeleton className="h-4 w-48" />
      </Variant>
      <Variant label="On the card, secondary, and tertiary backgrounds">
        <div className="flex flex-col gap-px">
          {BACKGROUNDS.map((background) => (
            <div key={background} className={`p-2 ${background}`}>
              <Skeleton className="h-4 w-48" />
            </div>
          ))}
        </div>
      </Variant>
      <Variant label="Wider than its box">
        <div className="w-40 card p-2">
          <Skeleton className="h-4 w-[295px] max-w-full" />
        </div>
      </Variant>
    </>
  ),
};
