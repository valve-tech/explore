/**
 * An alert that matched must reach its channels even when something beside it
 * fails: the history write, or the first read of the block or its logs.
 * Drives pollChain with a stubbed database, chain client, and fetch.
 */

import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

import { getRpcClient } from "../../src/services/chains/clients.js";
import { makeWatcher, pollChain } from "../../src/services/monitor/lifecycle.js";
import { pool } from "../../src/services/pool.js";

const ADDRESS = "0x1111111111111111111111111111111111111111";
const CHAIN_ID = 369;
const client = getRpcClient(CHAIN_ID);
const block = {
  transactions: [
    { hash: `0x${"ab".repeat(32)}`, from: ADDRESS, to: null, value: 0n, input: "0x" },
  ],
};

let nextAlertId = 1;
let notified: string[] = [];

function makeAlert() {
  const id = nextAlertId++;
  return {
    id,
    name: `alert ${id}`,
    type: "address_activity",
    chain_id: CHAIN_ID,
    conditions: { address: ADDRESS },
    notifications: [{ type: "webhook", url: `https://hook.test/${id}` }],
    enabled: true,
    cooldown_seconds: 60,
  };
}

/** Stub the three reads a poll makes. Each `fails` entry throws that often, then works. */
function stub(options: {
  alerts: ReturnType<typeof makeAlert>[];
  head: bigint;
  fails?: { block?: number; logs?: number; alerts?: number };
}) {
  const left = { block: 0, logs: 0, alerts: 0, ...options.fails };
  const failOr = <T>(kind: keyof typeof left, value: T) => async () => {
    if (left[kind]-- > 0) throw new Error(`${kind} read failed`);
    return value;
  };
  mock.method(pool, "query", failOr("alerts", { rows: options.alerts }) as never);
  mock.method(client, "getBlockNumber", async () => options.head);
  mock.method(client, "getLogs", failOr("logs", []) as never);
  return mock.method(client, "getBlock", failOr("block", block) as never);
}

const watcherAt = (head: bigint) => ({ ...makeWatcher(CHAIN_ID), lastProcessedBlock: head });

describe("monitor — a matched alert is not lost", () => {
  beforeEach(() => {
    notified = [];
    mock.method(globalThis, "fetch", (async (url: string) => {
      notified.push(url);
      return new Response("ok");
    }) as never);
    mock.method(pool, "connect", (async () => {
      throw new Error("database write failed");
    }) as never);
    for (const level of ["warn", "error"] as const) mock.method(console, level, () => {});
  });
  afterEach(() => mock.restoreAll());

  it("notifies every alert when the history write fails", async () => {
    const alerts = [makeAlert(), makeAlert()];
    stub({ alerts, head: 101n });
    await pollChain(watcherAt(100n));
    assert.deepEqual(notified, alerts.map((a) => `https://hook.test/${a.id}`));
  });

  it("holds the cooldown after a failed write, because the notification went out", async () => {
    stub({ alerts: [makeAlert()], head: 102n });
    await pollChain(watcherAt(100n));
    assert.equal(notified.length, 1);
  });

  for (const kind of ["block", "logs"] as const) {
    it(`retries a block whose ${kind} read failed, and notifies once`, async () => {
      stub({ alerts: [makeAlert()], head: 101n, fails: { [kind]: 1 } });
      const watcher = watcherAt(100n);
      await pollChain(watcher);
      assert.equal(watcher.lastProcessedBlock, 100n);
      assert.equal(notified.length, 0);
      await pollChain(watcher);
      assert.equal(watcher.lastProcessedBlock, 101n);
      assert.equal(notified.length, 1);
    });
  }

  it("skips a block that never loads after three polls, so the chain is not stuck", async () => {
    const getBlock = stub({ alerts: [makeAlert()], head: 101n, fails: { block: 99 } });
    const watcher = watcherAt(100n);
    for (let poll = 0; poll < 3; poll++) await pollChain(watcher);
    assert.equal(getBlock.mock.callCount(), 3);
    assert.equal(watcher.lastProcessedBlock, 101n);
  });

  it("still matches transactions when the logs never load", async () => {
    stub({ alerts: [makeAlert()], head: 101n, fails: { logs: 99 } });
    const watcher = watcherAt(100n);
    for (let poll = 0; poll < 3; poll++) await pollChain(watcher);
    assert.equal(notified.length, 1);
  });

  it("never skips a block because the alerts could not be read", async () => {
    stub({ alerts: [makeAlert()], head: 101n, fails: { alerts: 5 } });
    const watcher = watcherAt(100n);
    for (let poll = 0; poll < 5; poll++) await pollChain(watcher);
    assert.equal(watcher.lastProcessedBlock, 100n);
    await pollChain(watcher);
    assert.equal(notified.length, 1);
  });

  it("does not walk finished blocks again when a later one fails", async () => {
    const getBlock = stub({ alerts: [makeAlert()], head: 102n });
    let calls = 0;
    getBlock.mock.mockImplementation((async () => {
      if (++calls === 2) throw new Error("block read failed");
      return block;
    }) as never);
    const watcher = watcherAt(100n);
    await pollChain(watcher);
    assert.equal(watcher.lastProcessedBlock, 101n);
  });
});
