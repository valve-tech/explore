import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { TabBar, type TabItem } from "./TabBar";
import { Variant } from "../../storybook/Variant";

const meta: Meta = { title: "Primitives/TabBar" };
export default meta;

const FEW: TabItem<string>[] = [
  { key: "transactions", label: "Transactions", count: 50 },
  { key: "tokens", label: "Tokens", count: 0 },
  { key: "contract", label: "Contract" },
];

const MANY: TabItem<string>[] = [
  { key: "transactions", label: "Transactions", count: 1_284_551 },
  { key: "tokens", label: "Token balances", count: 98_765 },
  { key: "internal", label: "Internal transactions", count: 12 },
  { key: "contract", label: "Contract" },
  { key: "read", label: "Read contract" },
  { key: "write", label: "Write contract" },
  { key: "storage", label: "Storage layout" },
  { key: "events", label: "Events", count: 7 },
];

function Demo({
  tabs,
  size,
  trailing,
}: {
  tabs: TabItem<string>[];
  size?: "md" | "sm";
  trailing?: string;
}) {
  const [active, setActive] = useState(tabs[0]!.key);
  return (
    <div className="card">
      <TabBar
        tabs={tabs}
        active={active}
        onSelect={setActive}
        size={size}
        trailing={
          trailing === undefined ? undefined : (
            <span className="px-3 text-xs whitespace-nowrap theme-text-secondary">{trailing}</span>
          )
        }
      />
      <div className="p-2 text-xs theme-text-muted">Panel for {active}</div>
    </div>
  );
}

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Three tabs">
        <Demo tabs={FEW} />
      </Variant>
      <Variant label="One tab">
        <Demo tabs={FEW.slice(0, 1)} />
      </Variant>
      <Variant label="Eight tabs with large counts">
        <Demo tabs={MANY} />
      </Variant>
      <Variant label="Small size">
        <Demo tabs={FEW} size="sm" />
      </Variant>
      <Variant label="Three tabs with trailing content">
        <Demo tabs={FEW} trailing="2/3 sections ready" />
      </Variant>
      <Variant label="Eight tabs with trailing content">
        <Demo tabs={MANY} trailing="2/3 sections ready" />
      </Variant>
    </>
  ),
};
