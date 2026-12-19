import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "./_test-utils";

const ABI = [{ type: "function", name: "deposit", stateMutability: "payable", inputs: [], outputs: [] }];
vi.mock("../hooks/useContractSource", () => ({
  useContractSource: () => ({ data: { abi: ABI, contractName: "WETH" }, isLoading: false }),
}));

import BundleSimulator from "../components/BundleSimulator";
import SimulationForm from "../components/SimulationForm";
import StateDiffPanel from "../components/StateDiffPanel";
import TransactionBuilder from "../components/TransactionBuilder";

const ETHEREUM = { initialEntries: ["/eip155/1/build"] };
const ADDRESS = "0x1234567890123456789012345678901234567890";
const noop = () => {};

afterEach(() => vi.unstubAllGlobals());

describe("on Ethereum", () => {
  it("asks for values in ETH", () => {
    renderWithProviders(<SimulationForm onResult={noop} onLoading={noop} onError={noop} />, ETHEREUM);
    expect(screen.getByText("Value (ETH)")).toBeInTheDocument();
  });

  it("asks for bundle values in ETH", () => {
    renderWithProviders(<BundleSimulator />, ETHEREUM);
    expect(screen.getAllByText("Value (ETH)").length).toBeGreaterThan(0);
  });

  it("heads balance changes with ETH", () => {
    const change = { address: ADDRESS, before: "0", after: "1", delta: "1" };
    renderWithProviders(
      <StateDiffPanel stateDiff={{ balanceChanges: [change], storageChanges: [], nonceChanges: [] }} />,
      ETHEREUM,
    );
    expect(screen.getByText("Before (ETH)")).toBeInTheDocument();
  });

  it("builds in ETH and simulates on Ethereum, not the default chain", async () => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve(new Response(JSON.stringify({ ok: false, error: "stub" }))));
    vi.stubGlobal("fetch", fetchMock);
    renderWithProviders(<TransactionBuilder />, ETHEREUM);
    fireEvent.change(screen.getByPlaceholderText("0x..."), { target: { value: ADDRESS } });
    fireEvent.click(await screen.findByText("deposit"));
    expect(screen.getByText("Value (ETH)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /simulate/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0]![0]).toContain("/api/simulate/fork?chainid=1");
  });
});
