import type { Meta, StoryObj } from "@storybook/react-vite";
import { EmptyState } from "./EmptyState";
import { Variant } from "../../storybook/Variant";
import { hashOf } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/EmptyState" };
export default meta;

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Title only">
        <div className="card"><EmptyState title="No pending transactions" /></div>
      </Variant>
      <Variant label="Title, subtitle, and action">
        <div className="card">
          <EmptyState
            icon="heroicons:funnel"
            title="No transactions match your filters"
            subtitle="Try clearing the search or type filters."
            action={<button type="button" className="text-xs px-3 py-1.5 theme-secondary-bg theme-text">Clear filters</button>}
          />
        </div>
      </Variant>
      <Variant label="Long title and subtitle with an unbroken value">
        <div className="card">
          <EmptyState
            title={`No transaction ${hashOf(1)} on this chain`}
            subtitle={`The node answered, and it has no record of ${hashOf(1)}. It may be on another chain, or it may have left the mempool before a block included it.`}
          />
        </div>
      </Variant>
    </>
  ),
};
