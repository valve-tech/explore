import type { Meta, StoryObj } from "@storybook/react-vite";
import { TokensTab } from "./TokensTab";
import { AWKWARD_TOKENS, ONE_TOKEN } from "../../../storybook/fixtures";

/** Token balances. The loading and failed states belong to SectionFallback. */
const meta: Meta = { title: "Explorer/Address/TokensTab" };
export default meta;

const ignore = () => {};

export const EmptyNotIndexed: StoryObj = {
  render: () => <TokensTab tokens={[]} onNavigate={ignore} />,
};

export const EmptyIndexed: StoryObj = {
  render: () => <TokensTab tokens={[]} onNavigate={ignore} indexed />,
};

export const OneRow: StoryObj = {
  render: () => <TokensTab tokens={ONE_TOKEN} onNavigate={ignore} indexed />,
};

/**
 * Long names and symbols, a lure name, huge and tiny balances, a token with
 * no name or symbol, and a non-fungible token.
 */
export const AwkwardRows: StoryObj = {
  render: () => <TokensTab tokens={AWKWARD_TOKENS} onNavigate={ignore} indexed />,
};

export const ManyRows: StoryObj = {
  render: () => (
    <TokensTab
      tokens={Array.from({ length: 40 }, (_, index) => ({ ...ONE_TOKEN[0]!, name: `Token ${index + 1}` }))}
      onNavigate={ignore}
    />
  ),
};
