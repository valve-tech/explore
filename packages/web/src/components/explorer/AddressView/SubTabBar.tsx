import type { ReactNode } from "react";
import { TabBar } from "../../primitives/TabBar";

export type AddressSubTab =
  | "transactions"
  | "tokens"
  | "source"
  | "storage"
  | "diff"
  | "verify";

/** One of the contract-only tabs appended after Transactions/Tokens. */
export interface ExtraSubTab {
  key: AddressSubTab;
  label: string;
}

interface Props {
  active: AddressSubTab;
  onSelect: (tab: AddressSubTab) => void;
  txCount: number;
  tokenCount: number;
  /** Contract-only tabs (Source/Storage/Diff/Re-verify) — empty for a plain EOA. */
  extraTabs?: ExtraSubTab[];
  /** Shown at the right end of the strip, e.g. the load progress. */
  trailing?: ReactNode;
}

export function SubTabBar({
  active,
  onSelect,
  txCount,
  tokenCount,
  extraTabs = [],
  trailing,
}: Props) {
  // `aria-label` is load-bearing beyond accessibility: "Storage" is also an
  // AddressHeader quick-action button and a sidebar nav item, so a query for
  // it matches three different controls. Naming this strip is what lets a
  // caller — or a test — mean this one.
  return (
    <TabBar
      ariaLabel="Address sections"
      trailing={trailing}
      active={active}
      onSelect={onSelect}
      tabs={[
        { key: "transactions", label: "Transactions", count: txCount },
        { key: "tokens", label: "Token Balances", count: tokenCount },
        ...extraTabs,
      ]}
    />
  );
}
