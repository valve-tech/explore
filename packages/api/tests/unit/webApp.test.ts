import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import { webApp } from "../../src/middleware/webApp.js";

describe("webApp", () => {
  const dist = mkdtempSync(path.join(tmpdir(), "web-app-"));
  let server: Server;
  const get = (url: string) =>
    fetch(`http://localhost:${(server.address() as AddressInfo).port}${url}`);

  before(async () => {
    mkdirSync(path.join(dist, "assets"));
    writeFileSync(path.join(dist, "index.html"), "<html>app</html>");
    writeFileSync(path.join(dist, "assets", "now.js"), "export {}");
    await new Promise<void>((ready) => {
      server = express().use(webApp(dist)).listen(0, ready);
    });
  });
  after(() => {
    server.close();
    rmSync(dist, { recursive: true });
  });

  it("serves a script of this build", async () => {
    assert.equal(await (await get("/assets/now.js")).text(), "export {}");
  });

  it("answers an uncached 404 for a script of an older build", async () => {
    const res = await get("/assets/old.js");
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("cache-control"), "no-store");
  });

  it("serves the app at any of its routes, and leaves API misses alone", async () => {
    assert.equal(await (await get("/tx/0xabc")).text(), "<html>app</html>");
    assert.equal((await get("/api/nope")).status, 404);
  });
});
