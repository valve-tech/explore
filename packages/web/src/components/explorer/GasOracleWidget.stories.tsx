import type { Meta, StoryObj } from "@storybook/react-vite";
import { GasOracleWidget } from "./GasOracleWidget";
import { failWith, pendingForever } from "../../storybook/offline";
import { GAS_HUGE, GAS_PULSECHAIN, GAS_TINY, envelope } from "../../storybook/fixtures";

const meta: Meta = { title: "Explorer/GasOracleWidget" };
export default meta;

const ORACLE = "/api/gas/oracle";

export const Loading: StoryObj = { parameters: { api: { [ORACLE]: pendingForever } }, render: () => <GasOracleWidget /> };

export const Failed: StoryObj = {
  parameters: { api: { [ORACLE]: failWith(503, "The gas oracle has no blocks yet") } },
  render: () => <GasOracleWidget />,
};

export const PulseChain: StoryObj = {
  parameters: { api: { [ORACLE]: () => envelope(GAS_PULSECHAIN) } },
  render: () => <GasOracleWidget />,
};

/** Fees far below one gwei, a flat history, and an empty mempool. */
export const TinyFees: StoryObj = {
  parameters: { api: { [ORACLE]: () => envelope(GAS_TINY) } },
  render: () => <GasOracleWidget />,
};

/** Fees and counts far above anything seen, and a one-point history. */
export const HugeFees: StoryObj = {
  parameters: { api: { [ORACLE]: () => envelope(GAS_HUGE) } },
  render: () => <GasOracleWidget />,
};
