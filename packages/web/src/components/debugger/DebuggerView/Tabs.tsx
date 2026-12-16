import { TabBar } from "../../primitives/TabBar";

export type DebugTab = "debugger" | "calltree" | "gas" | "opcodes";

interface TabDef {
  key: DebugTab;
  label: string;
  count: number;
}

/** Tab row above the debugger's main content area. Shows a badge on tabs
 *  with countable data (step count for Debugger + Opcodes). */
export function Tabs({
  activeTab,
  setActiveTab,
  opcodeStepCount,
  hasCallTrace,
  hasGasProfile,
}: {
  activeTab: DebugTab;
  setActiveTab: (t: DebugTab) => void;
  opcodeStepCount: number;
  hasCallTrace: boolean;
  hasGasProfile: boolean;
}) {
  const tabs: TabDef[] = [
    { key: "debugger", label: "Step Debugger", count: opcodeStepCount },
    { key: "calltree", label: "Call Tree", count: hasCallTrace ? 1 : 0 },
    { key: "gas", label: "Gas Profile", count: hasGasProfile ? 1 : 0 },
    { key: "opcodes", label: "Opcodes", count: opcodeStepCount },
  ];

  return (
    <TabBar
      active={activeTab}
      onSelect={setActiveTab}
      tabs={tabs.map(({ key, label, count }) => ({
        key,
        label,
        // Only the step counts are real numbers; the others are has-data flags.
        count: key === "opcodes" || key === "debugger" ? count : undefined,
      }))}
    />
  );
}
