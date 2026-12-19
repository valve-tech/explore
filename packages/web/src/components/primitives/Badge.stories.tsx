import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge, type BadgeVariant } from "./Badge";
import { Variant } from "../../storybook/Variant";

const meta: Meta = { title: "Primitives/Badge" };
export default meta;

const VARIANTS: BadgeVariant[] = ["ok", "bad", "warn", "info", "neutral"];

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Each variant">
        <div className="flex flex-wrap gap-inline">
          {VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>{variant}</Badge>
          ))}
        </div>
      </Variant>
      <Variant label="Long label in a 160px box">
        <div className="w-40 card p-2">
          <Badge variant="info">Blob (4844) with a long qualifier that will not fit</Badge>
        </div>
      </Variant>
      <Variant label="Empty and one character">
        <div className="flex gap-inline">
          <Badge variant="warn">{""}</Badge>
          <Badge variant="ok">1</Badge>
        </div>
      </Variant>
      <Variant label="On the card, secondary, and tertiary backgrounds">
        <div className="flex flex-wrap gap-inline">
          {["theme-card-bg", "theme-secondary-bg", "theme-tertiary-bg"].map((background) => (
            <div key={background} className={`p-2 flex gap-inline ${background}`}>
              {VARIANTS.map((variant) => (
                <Badge key={variant} variant={variant}>{variant}</Badge>
              ))}
            </div>
          ))}
        </div>
      </Variant>
    </>
  ),
};
