import type { SubTab } from "./types";
import { TabBar } from "../../primitives/TabBar";

const BASE_TABS: SubTab[] = ["read", "write", "abi", "source"];

interface Props {
  active: SubTab;
  onSelect: (tab: SubTab) => void;
  readCount: number;
  writeCount: number;
  /** Show the chart tab — only for token contracts. */
  showChart?: boolean;
}

export function SubTabBar({
  active,
  onSelect,
  readCount,
  writeCount,
  showChart = false,
}: Props) {
  const tabs = showChart ? [...BASE_TABS, "chart" as SubTab] : BASE_TABS;
  const label = (tab: SubTab): string => {
    if (tab === "read") return `Read (${readCount})`;
    if (tab === "write") return `Write (${writeCount})`;
    if (tab === "source") return "Source";
    if (tab === "chart") return "Chart";
    return "ABI";
  };

  return (
    <TabBar active={active} onSelect={onSelect} tabs={tabs.map((tab) => ({ key: tab, label: label(tab) }))} />
  );
}
