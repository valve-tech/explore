import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import DebuggerView from "../components/debugger/DebuggerView";

/**
 * The public site keeps the opcode and gas routes closed but serves the call
 * tree. These render tests pin that the call tree works on its own, and that a
 * closed feature shows only inside the tabs that need it.
 */

vi.mock("../components/debugger/StepDebugger", () => ({
  default: () => <div data-testid="step-debugger" />,
}));
vi.mock("../components/debugger/GasProfiler", () => ({
  default: () => <div data-testid="gas-profiler" />,
}));
vi.mock("@valve-tech/trace-sdk", () => ({
  CallTree: () => <div data-testid="call-tree" />,
  GasFlamegraph: () => <div data-testid="gas-flamegraph" />,
  OpcodeViewer: () => <div data-testid="opcode-viewer" />,
  normalizeCallFrame: (frame: unknown) => frame,
  normalizeStructLogs: (steps: unknown) => steps,
}));

const fetchTrace = vi.hoisted(() => vi.fn());
const fetchGasProfile = vi.hoisted(() => vi.fn());
const fetchOpcodes = vi.hoisted(() => vi.fn());
vi.mock("../api/debugger", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/debugger")>();
  return { ...actual, fetchTrace, fetchGasProfile, fetchOpcodes };
});

const fetchTransaction = vi.hoisted(() => vi.fn());
vi.mock("../api/explorer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/explorer")>();
  return { ...actual, fetchTransaction };
});

vi.mock("../lib/recentDebuggerTxs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/recentDebuggerTxs")>();
  return { ...actual, recordDebuggerTx: vi.fn() };
});
vi.mock("../lib/recentEntities", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/recentEntities")>();
  return { ...actual, recordVisit: vi.fn() };
});

const VALID_HASH = "0x" + "a".repeat(64);
const CLOSED = "this feature is unavailable on this deployment";
const CALL_FRAME = {
  type: "CALL",
  from: "0x" + "1".repeat(40),
  to: "0x" + "2".repeat(40),
  gas: "0x5208",
  gasUsed: "0x5208",
  input: "0x",
  output: "0x",
  value: "0x0",
  calls: [],
};

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/debugger" element={<DebuggerView />} />
          <Route path="/debugger/:txHash" element={<DebuggerView />} />
          <Route path="/debugger/:txHash/:tab" element={<DebuggerView />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  fetchTrace.mockReset();
  fetchGasProfile.mockReset();
  fetchOpcodes.mockReset();
  fetchTransaction.mockReset();
  fetchTransaction.mockResolvedValue({ blockHash: "0x" + "b".repeat(64) });
});

describe("DebuggerView with the opcode routes closed", () => {
  beforeEach(() => {
    fetchTrace.mockResolvedValue({ ok: true, trace: CALL_FRAME, debugAvailable: true });
    fetchGasProfile.mockResolvedValue({ ok: false, error: CLOSED });
    fetchOpcodes.mockResolvedValue({ ok: false, error: CLOSED });
  });

  it("trace ok, opcodes 403: the bare URL opens the call tree, not the closed message", async () => {
    renderAt(`/debugger/${VALID_HASH}`);
    expect(await screen.findByTestId("call-tree")).toBeInTheDocument();
    expect(screen.queryByText("Debugger Not Available")).not.toBeInTheDocument();
    expect(screen.queryByText(/Full traces are turned off/)).not.toBeInTheDocument();
  });

  it("trace ok, opcodes 403: the opcode tab names the closed feature inside the tab", async () => {
    renderAt(`/debugger/${VALID_HASH}/opcodes`);
    expect(
      await screen.findByText(/Opcode traces are turned off on this public site/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Debugger Not Available")).not.toBeInTheDocument();
    expect(screen.queryByTestId("opcode-viewer")).not.toBeInTheDocument();
  });

  it("trace ok, opcodes 403: the step debugger tab names the closed feature inside the tab", async () => {
    renderAt(`/debugger/${VALID_HASH}/debugger`);
    expect(
      await screen.findByText(/Opcode traces are turned off on this public site/),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("step-debugger")).not.toBeInTheDocument();
  });
});

describe("DebuggerView with trace and opcodes both closed", () => {
  beforeEach(() => {
    fetchTrace.mockResolvedValue({ ok: false, error: CLOSED, debugAvailable: undefined });
    fetchGasProfile.mockResolvedValue({ ok: false, error: CLOSED });
    fetchOpcodes.mockResolvedValue({ ok: false, error: CLOSED });
  });

  it("shows the short Debugger Not Available panel", async () => {
    renderAt(`/debugger/${VALID_HASH}`);
    expect(await screen.findByText("Debugger Not Available")).toBeInTheDocument();
    expect(screen.queryByTestId("call-tree")).not.toBeInTheDocument();
  });
});

describe("DebuggerView with the trace budget spent", () => {
  beforeEach(() => {
    fetchTrace.mockResolvedValue({
      ok: false,
      error: "The trace service is busy, try again shortly.",
      debugAvailable: true,
      busy: true,
    });
    fetchGasProfile.mockResolvedValue({ ok: false, error: CLOSED });
    fetchOpcodes.mockResolvedValue({ ok: false, error: CLOSED });
  });

  it("shows a Trace Busy panel with the server's message, not a generic error", async () => {
    renderAt(`/debugger/${VALID_HASH}/calltree`);
    expect(await screen.findByText("Trace Busy")).toBeInTheDocument();
    expect(screen.getByText("The trace service is busy, try again shortly.")).toBeInTheDocument();
    expect(screen.queryByText("Trace Error")).not.toBeInTheDocument();
    expect(screen.queryByText("Debug API Not Available")).not.toBeInTheDocument();
  });
});
