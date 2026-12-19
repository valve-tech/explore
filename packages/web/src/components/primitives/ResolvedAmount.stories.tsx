import type { Meta, StoryObj } from "@storybook/react-vite";
import { ResolvedAmount } from "./ResolvedAmount";
import { Variant } from "../../storybook/Variant";

const meta: Meta = { title: "Primitives/ResolvedAmount" };
export default meta;

const AMOUNTS = [
  "0 PLS",
  "1.5 PLS",
  "5,456.51",
  "123,456,789,012.123456 PLS",
  "115,792,089,237,316,195,423,570,985,008,687,907,853,269.984665640564039457",
  "0.0₁₇1 PLS",
  "0.000000000000000001",
  "-42.123456789 PLS",
  "",
  "not a number",
];

export const Variants: StoryObj = {
  render: () => (
    <Variant label="Zero, ordinary, huge, tiny, negative, empty, and not a number">
      <table className="w-full table-fixed text-xs font-mono theme-text">
        <tbody>
          {AMOUNTS.map((amount) => (
            <tr key={amount} className="bs-t-muted">
              <td className="px-2 py-1 theme-text-muted break-all">{amount || "(empty)"}</td>
              <td className="px-2 py-1 text-right"><ResolvedAmount formatted={amount} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Variant>
  ),
};
