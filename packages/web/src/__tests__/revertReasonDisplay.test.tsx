import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ErrorPanel } from "../components/ForkSimulator/Panels";
import { toCallExpression } from "../components/explorer/TxDetail/callExpression";
import { OverviewSection } from "../components/explorer/TxDetail/OverviewSection";
import type { TransactionDetails } from "../api/explorer";
import { renderWithProviders } from "./_test-utils";

const failedCall = {
  to: "0x1", value: "0", valuePLS: "0", type: "CALL", input: "0x", isError: "1", errCode: "execution reverted",
};

it("shows why a call failed, and falls back to the node's words", () => {
  expect(toCallExpression({ ...failedCall, revertReason: "STF" }, "ETH").error).toBe("STF");
  expect(toCallExpression(failedCall, "ETH").error).toBe("execution reverted");
});

it("shows the transaction's own revert reason beside its status", () => {
  const tx = {
    hash: "0xabc", status: "reverted", blockNumber: "1", timestamp: 1, from: "0x1", to: "0x2", gas: "2", gasUsed: "1",
    gasPrice: "1", valuePLS: "0", nonce: 0, type: "legacy", contractAddress: null,
    revertReason: "PulseXRouter: INSUFFICIENT_OUTPUT_AMOUNT",
  } as unknown as TransactionDetails;
  renderWithProviders(<OverviewSection tx={tx} onNavigate={() => {}} />);
  expect(screen.getByText("PulseXRouter: INSUFFICIENT_OUTPUT_AMOUNT")).toBeInTheDocument();
});

it("explains a closed simulator and leaves a real error alone", () => {
  const { rerender } = render(<ErrorPanel message="this feature is unavailable on this deployment" />);
  expect(screen.getByText(/Simulations are turned off on this public site/)).toBeInTheDocument();
  rerender(<ErrorPanel message="insufficient funds" />);
  expect(screen.getByText("insufficient funds")).toBeInTheDocument();
});
