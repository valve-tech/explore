import type { Meta, StoryObj } from "@storybook/react-vite";
import { SectionFallback } from "./SectionFallback";
import { hashOf } from "../../../storybook/fixtures";

const meta: Meta = { title: "Explorer/Address/SectionFallback" };
export default meta;

const ignore = () => {};

export const Loading: StoryObj = {
  render: () => <SectionFallback label="the address overview" state={{ status: "loading" }} onRetry={ignore} />,
};

export const LoadingWithPlaceholderRows: StoryObj = {
  render: () => (
    <SectionFallback label="transactions" state={{ status: "loading" }} onRetry={ignore} placeholderRows={10} />
  ),
};

export const Failed: StoryObj = {
  render: () => (
    <SectionFallback
      label="token balances"
      state={{ status: "failed", reason: "The read took longer than 60 seconds." }}
      onRetry={ignore}
    />
  ),
};

/** A reason with an unbroken value and a raw server message. */
export const FailedWithLongReason: StoryObj = {
  render: () => (
    <SectionFallback
      label="transactions"
      state={{
        status: "failed",
        reason: `HTTP 502 from /api/address/${hashOf(1)}${hashOf(2).slice(2)}/txs?page=1&pageSize=100: upstream connect error or disconnect/reset before headers. reset reason: connection termination`,
      }}
      onRetry={ignore}
    />
  ),
};
