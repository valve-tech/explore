import type { Meta, StoryObj } from "@storybook/react-vite";
import StateDiffPanel from "./StateDiffPanel";
import type { StateDiff } from "../api/simulate";
import { COUNTERPARTY, OWNER, ROUTER, hashOf } from "../storybook/fixtures";

/** The state panel. No story has a verified storage layout, so slots show as raw words. */
const meta: Meta = {
  title: "Simulation/StateDiffPanel",
  parameters: { api: { "/api/source": () => new Response(null, { status: 404 }) } },
};
export default meta;

const WORD_ZERO = `0x${"0".repeat(64)}`;

const ONE: StateDiff = {
  balanceChanges: [{ address: OWNER, before: "1000000000000000000", after: "500000000000000000", delta: "-500000000000000000" }],
  storageChanges: [],
  nonceChanges: [],
};

const AWKWARD: StateDiff = {
  balanceChanges: [
    { address: OWNER, before: "1000000000000000000", after: "500000000000000000", delta: "-500000000000000000" },
    { address: COUNTERPARTY, before: "0", after: "1", delta: "1" },
    {
      address: ROUTER,
      before: "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      after: "0",
      delta: "-115792089237316195423570985008687907853269984665640564039457584007913129639935",
    },
    { address: ROUTER, before: "7", after: "7", delta: "0" },
  ],
  storageChanges: [
    { address: ROUTER, contractName: "UniswapV2Router02", slot: hashOf(1), before: WORD_ZERO, after: hashOf(2), decodedName: "reserve0" },
    { address: ROUTER, contractName: "UniswapV2Router02", slot: WORD_ZERO, before: hashOf(3), after: WORD_ZERO },
    {
      address: COUNTERPARTY,
      contractName: "AContractWhoseVerifiedNameIsLongerThanTheHeaderRowCanHoldOnAPhoneScreen",
      slot: hashOf(4),
      before: hashOf(5),
      after: hashOf(6),
      decodedName: "balances[0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984].lockedUntilTimestamp",
    },
    { address: OWNER, slot: hashOf(7), before: WORD_ZERO, after: hashOf(8) },
  ],
  nonceChanges: [
    { address: OWNER, before: 12, after: 13 },
    { address: ROUTER, before: 0, after: Number.MAX_SAFE_INTEGER },
  ],
};

export const Empty: StoryObj = {
  render: () => <StateDiffPanel stateDiff={{ balanceChanges: [], storageChanges: [], nonceChanges: [] }} />,
};

export const OneBalanceChange: StoryObj = { render: () => <StateDiffPanel stateDiff={ONE} /> };

export const StorageOnly: StoryObj = {
  render: () => <StateDiffPanel stateDiff={{ ...AWKWARD, balanceChanges: [], nonceChanges: [] }} />,
};

/** Huge and zero balances, long names, and every section at once. */
export const AwkwardValues: StoryObj = { render: () => <StateDiffPanel stateDiff={AWKWARD} /> };

export const ManyRows: StoryObj = {
  render: () => (
    <StateDiffPanel
      stateDiff={{
        balanceChanges: Array.from({ length: 30 }, (_, index) => ({
          address: hashOf(index).slice(0, 42),
          before: String(index * 10 ** 15),
          after: String((index + 1) * 10 ** 15),
          delta: String(10 ** 15),
        })),
        storageChanges: Array.from({ length: 30 }, (_, index) => ({
          address: ROUTER,
          slot: hashOf(index),
          before: WORD_ZERO,
          after: hashOf(index + 1),
        })),
        nonceChanges: [],
      }}
    />
  ),
};
