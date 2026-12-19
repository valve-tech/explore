import type { Meta, StoryObj } from "@storybook/react-vite";
import { LoadStatusBar } from "./LoadStatusBar";
import { SubTabBar } from "./SubTabBar";
import type { SectionSummary } from "./sectionState";
import { Variant } from "../../../storybook/Variant";

/** The load progress line, at the end of the tab row where the app puts it. */
const meta: Meta = { title: "Explorer/Address/LoadStatusBar" };
export default meta;

const loading = { status: "loading" } as const;
const ready = { status: "ready", data: null } as const;
const failed = { status: "failed", reason: "The read timed out" } as const;

const ignore = () => {};

function row(sections: SectionSummary[]) {
  return (
    <SubTabBar
      active="transactions"
      onSelect={ignore}
      txCount={194_077}
      tokenCount={312}
      extraTabs={[]}
      trailing={<LoadStatusBar sections={sections} />}
    />
  );
}

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="All three loading">
        {row([
          { label: "overview", state: loading },
          { label: "transactions", state: loading },
          { label: "token balances", state: loading },
        ])}
      </Variant>
      <Variant label="One ready, two loading">
        {row([
          { label: "overview", state: ready },
          { label: "transactions", state: loading },
          { label: "token balances", state: loading },
        ])}
      </Variant>
      <Variant label="One failed, one loading">
        {row([
          { label: "overview", state: ready },
          { label: "transactions", state: failed },
          { label: "token balances", state: loading },
        ])}
      </Variant>
      <Variant label="All failed">
        {row([
          { label: "overview", state: failed },
          { label: "transactions", state: failed },
          { label: "token balances", state: failed },
        ])}
      </Variant>
      <Variant label="All ready: the line is gone">
        {row([
          { label: "overview", state: ready },
          { label: "transactions", state: ready },
          { label: "token balances", state: ready },
        ])}
      </Variant>
    </>
  ),
};
