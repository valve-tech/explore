import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Dropdown, type DropdownOption } from "./Dropdown";
import { Variant, EdgeFrame } from "../../storybook/Variant";
import { LONG_SIGNATURE } from "../../storybook/fixtures";

/** Dropdown, and through it Popover and usePopover. */
const meta: Meta = { title: "Primitives/Dropdown" };
export default meta;

const SORTS: DropdownOption<string>[] = [
  { value: "rank", label: "node order" },
  { value: "tip", label: "priority tip ↓" },
  { value: "cap", label: "fee cap ↓" },
  { value: "nonce", label: "nonce ↑" },
];

const MANY: DropdownOption<string>[] = Array.from({ length: 40 }, (_, index) => ({
  value: String(index),
  label: `${(index + 1) * 25} rows`,
}));

const LONG: DropdownOption<string>[] = [
  { value: "short", label: "short" },
  { value: "long", label: LONG_SIGNATURE },
];

function Demo({
  options,
  start,
  align = "left",
}: {
  options: DropdownOption<string>[];
  start: string;
  align?: "left" | "right";
}) {
  const [value, setValue] = useState(start);
  return <Dropdown value={value} onChange={setValue} options={options} ariaLabel="Demo menu" align={align} />;
}

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Four options">
        <Demo options={SORTS} start="tip" />
      </Variant>
      <Variant label="One option">
        <Demo options={SORTS.slice(0, 1)} start="rank" />
      </Variant>
      <Variant label="Forty options">
        <Demo options={MANY} start="3" />
      </Variant>
      <Variant label="A very long option, selected, in a 200px box">
        <div className="w-[200px] card p-2">
          <Demo options={LONG} start="long" />
        </div>
      </Variant>
      <Variant label="A value that matches no option">
        <Demo options={SORTS} start="missing" />
      </Variant>
    </>
  ),
};

/** Open each menu: the list must stay on screen and not be cut off. */
export const MenuAtEachEdge: StoryObj = {
  render: () => (
    <EdgeFrame trigger={(index) => <Demo options={SORTS} start="tip" align={index % 2 === 0 ? "left" : "right"} />} />
  ),
};

export const LongMenuAtEachEdge: StoryObj = {
  render: () => <EdgeFrame trigger={() => <Demo options={MANY} start="3" />} />,
};

export const WideMenuAtEachEdge: StoryObj = {
  render: () => <EdgeFrame trigger={() => <Demo options={LONG} start="short" />} />,
};
