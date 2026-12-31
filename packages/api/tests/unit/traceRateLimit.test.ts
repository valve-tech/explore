/**
 * Unit tests for the per-IP cap on the call-tree route.
 *
 * The contract: parsing rejects bad values at startup, a cap of 0 disables it,
 * and once one IP reaches the cap the middleware answers 429 with Retry-After
 * and does not call next. A separate prefix keeps its count apart from the
 * general `/api` bucket.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseTraceRateLimitPerMinute } from "../../src/config/traceRateLimit.js";
import { ipRateLimit } from "../../src/middleware/auth.js";

interface FakeResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: unknown;
  status(code: number): FakeResponse;
  set(name: string, value: string): FakeResponse;
  json(payload: unknown): FakeResponse;
}

const makeResponse = (): FakeResponse => {
  const response: FakeResponse = {
    statusCode: 200,
    headers: {},
    body: undefined,
    status(code) {
      response.statusCode = code;
      return response;
    },
    set(name, value) {
      response.headers[name] = value;
      return response;
    },
    json(payload) {
      response.body = payload;
      return response;
    },
  };
  return response;
};

const makeRequest = (ip: string) => ({ ip, socket: { remoteAddress: ip } });

/** Run the middleware once and report whether it passed the request on. */
const runOnce = (
  middleware: ReturnType<typeof ipRateLimit>,
  ip: string,
): { passed: boolean; response: FakeResponse } => {
  const response = makeResponse();
  let passed = false;
  middleware(makeRequest(ip) as never, response as never, () => {
    passed = true;
  });
  return { passed, response };
};

describe("parseTraceRateLimitPerMinute", () => {
  it("defaults to 30 when unset or empty", () => {
    assert.equal(parseTraceRateLimitPerMinute(undefined), 30);
    assert.equal(parseTraceRateLimitPerMinute(""), 30);
  });

  it("accepts a whole number, including 0 to disable", () => {
    assert.equal(parseTraceRateLimitPerMinute("0"), 0);
    assert.equal(parseTraceRateLimitPerMinute("12"), 12);
  });

  it("throws on a non-integer or negative value", () => {
    assert.throws(() => parseTraceRateLimitPerMinute("-1"), /whole number/);
    assert.throws(() => parseTraceRateLimitPerMinute("2.5"), /whole number/);
    assert.throws(() => parseTraceRateLimitPerMinute("many"), /whole number/);
  });
});

describe("ipRateLimit", () => {
  it("passes requests up to the cap, then answers 429 with Retry-After", () => {
    const middleware = ipRateLimit("test-cap", 2);
    assert.equal(runOnce(middleware, "203.0.113.1").passed, true);
    assert.equal(runOnce(middleware, "203.0.113.1").passed, true);
    const blocked = runOnce(middleware, "203.0.113.1");
    assert.equal(blocked.passed, false);
    assert.equal(blocked.response.statusCode, 429);
    assert.match(blocked.response.headers["Retry-After"] ?? "", /^\d+$/);
    assert.deepEqual(blocked.response.body, { ok: false, error: "Rate limit exceeded" });
  });

  it("counts each IP separately", () => {
    const middleware = ipRateLimit("test-per-ip", 1);
    assert.equal(runOnce(middleware, "203.0.113.10").passed, true);
    assert.equal(runOnce(middleware, "203.0.113.11").passed, true);
    assert.equal(runOnce(middleware, "203.0.113.10").passed, false);
  });

  it("keeps a separate count for a different prefix", () => {
    const traceCap = ipRateLimit("test-prefix-trace", 1);
    const generalCap = ipRateLimit("test-prefix-general", 1);
    assert.equal(runOnce(traceCap, "203.0.113.20").passed, true);
    assert.equal(runOnce(traceCap, "203.0.113.20").passed, false);
    assert.equal(runOnce(generalCap, "203.0.113.20").passed, true);
  });

  it("with a cap of 0, never blocks", () => {
    const middleware = ipRateLimit("test-disabled", 0);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.equal(runOnce(middleware, "203.0.113.30").passed, true);
    }
  });
});
