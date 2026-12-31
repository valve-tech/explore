/**
 * Unit tests for the process-wide budget on uncached upstream debug calls.
 *
 * The contract: a window allows exactly its limit, refuses the rest, and opens
 * again after 60 seconds. A limit of 0 allows every call. The setting parses to
 * a whole number, defaulting to 120.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseTraceUpstreamPerMinute } from "../../src/config/traceUpstream.js";
import { createUpstreamBudget } from "../../src/services/tracer/upstreamBudget.js";

/** A clock the test moves by hand. */
const manualClock = (start: number): { now: () => number; advance: (ms: number) => void } => {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
  };
};

describe("createUpstreamBudget", () => {
  it("allows exactly the limit in one window, then refuses", () => {
    const budget = createUpstreamBudget(3, manualClock(0).now);
    assert.equal(budget.take(), true);
    assert.equal(budget.take(), true);
    assert.equal(budget.take(), true);
    assert.equal(budget.take(), false);
    assert.equal(budget.take(), false);
  });

  it("opens again once the 60 second window has passed", () => {
    const clock = manualClock(0);
    const budget = createUpstreamBudget(1, clock.now);
    assert.equal(budget.take(), true);
    assert.equal(budget.take(), false);
    clock.advance(59_999);
    assert.equal(budget.take(), false);
    clock.advance(1);
    assert.equal(budget.take(), true);
  });

  it("a limit of 0 allows every call", () => {
    const budget = createUpstreamBudget(0, manualClock(0).now);
    for (let call = 0; call < 500; call += 1) {
      assert.equal(budget.take(), true);
    }
  });

  it("a spent window does not carry into the next one", () => {
    const clock = manualClock(0);
    const budget = createUpstreamBudget(2, clock.now);
    budget.take();
    budget.take();
    clock.advance(60_000);
    assert.equal(budget.take(), true);
    assert.equal(budget.take(), true);
    assert.equal(budget.take(), false);
  });
});

describe("createUpstreamBudget retryAfterSeconds", () => {
  it("counts down the rest of the window, rounded up to whole seconds", () => {
    const clock = manualClock(0);
    const budget = createUpstreamBudget(1, clock.now);
    budget.take();
    assert.equal(budget.retryAfterSeconds(), 60);
    clock.advance(10_500);
    assert.equal(budget.retryAfterSeconds(), 50);
    clock.advance(50_000);
    assert.equal(budget.retryAfterSeconds(), 0);
  });

  it("is 0 for a disabled budget", () => {
    assert.equal(createUpstreamBudget(0, manualClock(0).now).retryAfterSeconds(), 0);
  });
});

describe("parseTraceUpstreamPerMinute", () => {
  it("defaults to 120 when unset or empty", () => {
    assert.equal(parseTraceUpstreamPerMinute(undefined), 120);
    assert.equal(parseTraceUpstreamPerMinute(""), 120);
  });

  it("accepts 0 and whole numbers", () => {
    assert.equal(parseTraceUpstreamPerMinute("0"), 0);
    assert.equal(parseTraceUpstreamPerMinute("45"), 45);
  });

  it("throws on a non-integer or negative value", () => {
    assert.throws(() => parseTraceUpstreamPerMinute("-5"), /whole number/);
    assert.throws(() => parseTraceUpstreamPerMinute("1.5"), /whole number/);
    assert.throws(() => parseTraceUpstreamPerMinute("lots"), /whole number/);
  });
});
