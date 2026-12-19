import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "./_test-utils";

const ABI = [{ type: "function", name: "deposit", stateMutability: "payable", inputs: [], outputs: [] }];
vi.mock("../hooks/useContractSource", () => ({
  useContractSource: () => ({ data: { abi: ABI, contractName: "WETH" }, isLoading: false }),
}));

import BundleSimulator from "../components/BundleSimulator";
import SimulationForm from "../components/SimulationForm";
import TransactionBuilder from "../components/TransactionBuilder";

const ETHEREUM = { initialEntries: ["/eip155/1/build"] };
const ADDRESS = "0x1234567890123456789012345678901234567890";
const noop = () => {};

afterEach(() => vi.unstubAllGlobals());

describe("on Ethereum", () => {
  it("asks for values in ETH", () => {
    renderWithProviders(<SimulationForm onResult={noop} onLoading={noop} onError={noop} />, ETHEREUM);
    expect(screen.getByText("Value (ETH)")).toBeInTheDocument();
    expect(screen.getByText("ETH")).toBeInTheDocument();
    expect(screen.queryByText("PLS")).toBeNull();
  });

  it("asks for bundle values in ETH", () => {
    renderWithProviders(<BundleSimulator />, ETHEREUM);
    expect(screen.getAllByText("Value (ETH)").length).toBeGreaterThan(0);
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
