import type { Meta, StoryObj } from "@storybook/react-vite";
import Timestamp from "./Timestamp";
import { Variant } from "../../storybook/Variant";

const meta: Meta = { title: "Primitives/Timestamp" };
export default meta;

/** A fixed clock, so the ages do not change between two looks. */
const NOW = Date.UTC(2026, 11, 19, 12, 0, 0);
const SECONDS = NOW / 1000;

const CASES: [string, number | string | null | undefined][] = [
  ["now", SECONDS],
  ["5 seconds ago", SECONDS - 5],
  ["90 seconds ago", SECONDS - 90],
  ["3 hours ago", SECONDS - 3 * 3600],
  ["40 days ago", SECONDS - 40 * 86_400],
  ["6 years ago", SECONDS - 6 * 365 * 86_400],
  ["the genesis block (0)", 0],
  ["one minute in the future", SECONDS + 60],
  ["a decimal string from the API", String(SECONDS - 600)],
  ["null", null],
  ["an empty string", ""],
  ["not a number", "soon"],
];

export const Variants: StoryObj = {
  render: () => (
    <Variant label="Each input beside what renders">
      <table className="text-xs theme-text">
        <tbody>
          {CASES.map(([label, value]) => (
            <tr key={label} className="bs-t-muted">
              <td className="px-2 py-1 theme-text-muted">{label}</td>
              <td className="px-2 py-1 whitespace-nowrap"><Timestamp ts={value} now={NOW} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Variant>
  ),
};
