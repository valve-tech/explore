/**
 * Unit tests for `TRUST_PROXY` and the per-IP cap behind a proxy.
 *
 * The contract: with a hop count set, two clients that arrive through the proxy
 * with different forwarded addresses get separate buckets. With no setting, the
 * forwarded header is ignored, so both count as the proxy and share one bucket.
 */

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { parseTrustProxy } from "../../src/config/trustProxy.js";
import { ipRateLimit } from "../../src/middleware/auth.js";

const startApp = (trustProxy: number | string | undefined): Promise<{ server: Server; url: string }> =>
  new Promise((resolve) => {
    const app = express();
    if (trustProxy !== undefined) app.set("trust proxy", trustProxy);
    app.get("/capped", ipRateLimit(`test-proxy-${String(trustProxy)}`, 1), (_req, res) => {
      res.json({ ok: true });
    });
    const server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, url: `http://127.0.0.1:${port}/capped` });
    });
  });

const statusFor = async (url: string, forwardedFor: string): Promise<number> => {
  const res = await fetch(url, { headers: { "X-Forwarded-For": forwardedFor } });
  return res.status;
};

describe("parseTrustProxy", () => {
  it("is undefined when unset or empty", () => {
    assert.equal(parseTrustProxy(undefined), undefined);
    assert.equal(parseTrustProxy(""), undefined);
  });

  it("reads a whole number as a hop count", () => {
    assert.equal(parseTrustProxy("1"), 1);
  });

  it("keeps a trust list, trimmed", () => {
    assert.equal(parseTrustProxy("loopback ,uniquelocal"), "loopback, uniquelocal");
  });

  it("refuses true and empty list entries", () => {
    assert.throws(() => parseTrustProxy("TRUE"), /must not be "true"/);
    assert.throws(() => parseTrustProxy("loopback,,uniquelocal"), /empty entry/);
  });
});

describe("per-IP cap behind a trusted proxy", () => {
  let trusted: { server: Server; url: string };
  let untrusted: { server: Server; url: string };

  before(async () => {
    trusted = await startApp(1);
    untrusted = await startApp(undefined);
  });

  after(() => {
    trusted.server.close();
    untrusted.server.close();
  });

  it("gives two forwarded clients separate buckets when TRUST_PROXY is set", async () => {
    assert.equal(await statusFor(trusted.url, "203.0.113.5"), 200);
    assert.equal(await statusFor(trusted.url, "203.0.113.5"), 429);
    assert.equal(await statusFor(trusted.url, "198.51.100.7"), 200);
  });

  it("without TRUST_PROXY, both forwarded clients share the proxy's bucket", async () => {
    assert.equal(await statusFor(untrusted.url, "203.0.113.5"), 200);
    assert.equal(await statusFor(untrusted.url, "198.51.100.7"), 429);
  });
});
