import type { Meta, StoryObj } from "@storybook/react-vite";
import BlockView from "./BlockView";
import { failWith, pendingForever } from "../../storybook/offline";
import { hashOf } from "../../storybook/fixtures";

/**
 * The block skeleton and the block error card. The loaded block is a whole
 * page and has no story yet.
 */
const meta: Meta = { title: "Explorer/BlockView" };
export default meta;

const ignore = () => {};

export const SkeletonForANumber: StoryObj = {
  parameters: { api: { "/api": pendingForever } },
  render: () => <BlockView numberOrHash="24371902" onNavigate={ignore} />,
};

export const SkeletonForAHash: StoryObj = {
  parameters: { api: { "/api": pendingForever } },
  render: () => <BlockView numberOrHash={hashOf(1)} onNavigate={ignore} />,
};

export const Failed: StoryObj = {
  parameters: { api: { "/api": failWith(502, "The node did not answer eth_getBlockByNumber within 10 seconds") } },
  render: () => <BlockView numberOrHash="24371902" onNavigate={ignore} />,
};
