import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchTrace } from "../api/debugger";

/**
 * The trace route answers 503 with `busy: true` when the server's trace budget
 * is spent. The client must read that flag from the body, so the page can say
 * "busy, try again" instead of a generic failure.
 */

const HASH = "0x" + "c".repeat(64);
const BUSY_TEXT = "The trace service is busy, try again shortly.";

function stubFetch(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchTrace with the trace budget spent", () => {
  it("reports a 503 busy answer as busy, with the server's message", async () => {
    stubFetch(503, { ok: false, error: BUSY_TEXT, debugAvailable: true, busy: true });
    const result = await fetchTrace(HASH, 369);
    expect(result.ok).toBe(false);
    expect(result.busy).toBe(true);
    expect(result.error).toBe(BUSY_TEXT);
  });

  it("does not call a 503 without the busy flag busy (no debug namespace)", async () => {
    stubFetch(503, { ok: false, error: "debug namespace missing", debugAvailable: false });
    const result = await fetchTrace(HASH, 369);
    expect(result.busy).toBe(false);
    expect(result.debugAvailable).toBe(false);
  });

  it("does not call a 500 busy", async () => {
    stubFetch(500, { ok: false, error: "RPC error", debugAvailable: true, busy: true });
    const result = await fetchTrace(HASH, 369);
    expect(result.busy).toBe(false);
  });
});
