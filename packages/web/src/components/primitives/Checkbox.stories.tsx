import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Checkbox } from "./Checkbox";
import { Variant } from "../../storybook/Variant";

const meta: Meta = { title: "Primitives/Checkbox" };
export default meta;

function Demo({ label, disabled = false, start = false }: { label?: string; disabled?: boolean; start?: boolean }) {
  const [checked, setChecked] = useState(start);
  return <Checkbox checked={checked} onChange={setChecked} label={label} disabled={disabled} />;
}

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Off and on">
        <div className="flex gap-row">
          <Demo label="Fetch the interface" />
          <Demo label="Fetch the interface" start />
        </div>
      </Variant>
      <Variant label="Disabled, off and on">
        <div className="flex gap-row">
          <Demo label="Fetch the interface" disabled />
          <Demo label="Fetch the interface" disabled start />
        </div>
      </Variant>
      <Variant label="No label">
        <Demo start />
      </Variant>
      <Variant label="Long label in a 200px box">
        <div className="w-[200px] card p-2">
          <Demo label="Decode every event log with the verified interface when one is on file" start />
        </div>
      </Variant>
    </>
  ),
};
