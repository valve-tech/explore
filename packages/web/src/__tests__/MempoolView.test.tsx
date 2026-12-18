import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "./_test-utils";
import type { MempoolPending, PendingTx } from "../api/mempool";

/**
 * Component-level tests for MempoolView. Asserts that the extracted
 * filter/sort pipeline (MempoolView/sort.ts) and gwei formatter
 * (MempoolView/formatters.ts) are wired through to the rendered UI —
 * the unit tests prove the pure logic; these prove the wiring.
 *
 * The api/mempool module is mocked so the component sees deterministic
 * data; useTrackedTxs is stubbed empty to avoid touching the real
 * localStorage-backed store across tests.
 */

vi.mock("../api/mempool", () => ({
  fetchPending: vi.fn(),
}));

vi.mock("../hooks/useTrackedTxs", () => ({
  useTrackedTxs: () => [],
}));

import MempoolView from "../components/mempool/MempoolView";
import { fetchPending } from "../api/mempool";

const mockFetch = fetchPending as unknown as ReturnType<typeof vi.fn>;

function tx(overrides: Partial<PendingTx> = {}): PendingTx {
  return {
    hash: "0x" + "a".repeat(64),
    from: "0x" + "b".repeat(40),
    nonce: 0,
    type: "eip1559",
    gasPrice: null,
    maxFeePerGas: "1000000000",
    maxPriorityFeePerGas: "500000000",
    ...overrides,
  };
}

function snapshot(transactions: PendingTx[]): MempoolPending {
  return {
    transactions,
    pendingCount: transactions.length,
    queuedCount: 0,
    truncated: false,
  };
}

describe("<MempoolView />", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the loading copy while the query is pending", () => {
    mockFetch.mockImplementation(() => new Promise(() => {})); // never resolves
    renderWithProviders(<MempoolView />);
    expect(
      screen.getByText(/Loading pending transactions/i),
    ).toBeInTheDocument();
  });

  it("renders the API's error message on failure", async () => {
    mockFetch.mockRejectedValue(new Error("upstream RPC timeout"));
    renderWithProviders(<MempoolView />);
    expect(
      await screen.findByText(/upstream RPC timeout/i),
    ).toBeInTheDocument();
  });

  it("shows the empty state when the mempool returns zero pending", async () => {
    mockFetch.mockResolvedValue(snapshot([]));
    renderWithProviders(<MempoolView />);
    expect(
      await screen.findByText(/No pending transactions/i),
    ).toBeInTheDocument();
  });

  it("renders one row per tx with the formatted gas readout from gweiDisp", async () => {
    mockFetch.mockResolvedValue(
      snapshot([
        tx({
          hash: "0x" + "1".repeat(64),
          from: "0x" + "2".repeat(40),
          // 1.5 gwei tip / 2 gwei cap
          maxPriorityFeePerGas: "1500000000",
          maxFeePerGas: "2000000000",
        }),
      ]),
    );
    renderWithProviders(<MempoolView />);

    // gweiDisp produces "1.5" for tip and "2" for cap, glued together
    // in the same gas-cell <span>. Match the whole readout shape so
    // we're verifying the cell's full output, not just one bare digit
    // that might appear elsewhere in the table chrome.
    await waitFor(() => {
      const rows = screen.getAllByText((_content, node) => {
        const text = node?.textContent ?? "";
        return /tip 1\.5\s*\/\s*cap 2\s*gwei/.test(text);
      });
      expect(rows.length).toBeGreaterThan(0);
    });
  });

  it("filters rows when a search query is typed (filterAndSortPending wired up)", async () => {
    // Two distinct types so the toolbar's "showing X of Y" copy renders
    // (it's gated on presentTypes.length > 1).
    const a = tx({
      hash: "0xaaa" + "0".repeat(61),
      from: "0xaaa" + "0".repeat(37),
      type: "eip1559",
    });
    const b = tx({
      hash: "0xbbb" + "0".repeat(61),
      from: "0xbbb" + "0".repeat(37),
      type: "legacy",
      maxFeePerGas: null,
      maxPriorityFeePerGas: null,
      gasPrice: "1000000000",
    });
    mockFetch.mockResolvedValue(snapshot([a, b]));
    renderWithProviders(<MempoolView />);

    const input = await screen.findByPlaceholderText(/from address or tx hash/i);
    // Both rows visible before filtering
    await screen.findByText(/showing 2 of 2/i);

    fireEvent.change(input, { target: { value: "0xbbb" } });

    // After filtering, the toolbar's "showing X of Y" reflects 1 of 2
    await waitFor(() => {
      expect(screen.getByText(/showing 1 of 2/i)).toBeInTheDocument();
    });
  });
});

describe("<MempoolView /> on a phone", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("draws ten skeleton cards and no table while loading", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));
    const { container } = renderWithProviders(<MempoolView />);
    expect(container.querySelector("table")).toBeNull();
    expect(screen.getByText(/Loading pending transactions/i)).toBeInTheDocument();
    // Ten cards plus the screen-reader line.
    expect(container.querySelectorAll("ul[aria-busy='true'] > li")).toHaveLength(11);
  });

  it("renders one clipped card per transaction with its links, pin and gas", async () => {
    const hash = "0x" + "1".repeat(64);
    const from = "0x" + "2".repeat(40);
    mockFetch.mockResolvedValue(
      snapshot([
        tx({ hash, from, nonce: 7, maxPriorityFeePerGas: "1500000000", maxFeePerGas: "2000000000" }),
        tx({ hash: "0x" + "3".repeat(64) }),
      ]),
    );
    const { container } = renderWithProviders(<MempoolView />);

    await screen.findByText(/showing 2 of 2/i);
    expect(container.querySelector("table")).toBeNull();
    const cards = container.querySelectorAll("ul[aria-busy='false'] > li");
    expect(cards).toHaveLength(2);

    const card = cards[0]!;
    // The full values stay in the text, clipped on one line instead of wrapped.
    expect(card.textContent).toContain(hash);
    expect(card.textContent).toContain(from);
    expect(card.querySelectorAll(".mt-lead")).toHaveLength(2);
    expect(card.querySelector(".break-all")).toBeNull();
    expect(card.textContent).toMatch(/nonce 7/);
    expect(card.textContent).toMatch(/tip 1\.5\s*\/\s*cap 2\s*gwei/);
    expect(card.textContent).toContain("EIP-1559");
    expect(card.querySelector("button[aria-label='Track this transaction']")).not.toBeNull();
  });

  it("holds the cards still while the pointer is over the list", async () => {
    mockFetch.mockResolvedValue(snapshot([tx()]));
    const { container } = renderWithProviders(<MempoolView />);
    await screen.findByText(/showing 1 of 1/i);
    fireEvent.mouseEnter(container.querySelector("ul[aria-busy]")!);
    expect(await screen.findByText("paused")).toBeInTheDocument();
  });
});
