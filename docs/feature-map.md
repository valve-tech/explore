# Feature map

What each user-facing feature is, where its code lives, and what state it is in
on the public site, https://explore.valve.city. Checked on 2026-12-31.

## How to read this

Status words:

```
live                        works on the public site
closed on the public site   the web server refuses its endpoints (403 or 503)
partial                     works, but part of it is missing in production
not wired                   no working route or endpoint in production
```

The "How" column says how I checked the status:

```
request   a GET request to production on 2026-12-31 gave this answer
code      inferred from the code, the deploy files, or both
```

The production gate lives in the valve monorepo, in
`deploy/explorer/a943/caddy/explore.valve.city.conf`. It answers:

```
Path                                       Answer
/api/source/<address>/analyze              503
/api/actions, /api/actions/*               503
/api/keys, /api/keys/*                     503
/api/(alerts|testnets|simulate|debug)(/|$) 403
everything else                            passed to the app on 127.0.0.1:3030
```

The 403 pattern needs a `/` or the end of the path after the word. So
`/api/simulate-bundle` does NOT match it, and it reaches the app. A GET to it
returned the app's own 404 page, not the 403.

The production image has no `anvil` and no `heimdall` binary
(`deploy/explorer/a943/trace-compose.yml`). `HOLDINGS_GRAPHQL_URL` is not set
there either.

Chains in the code: 1 (Ethereum), 369 (PulseChain), 943 (PulseChain Testnet v4),
and 11155111 (Sepolia). "all 4" below means these four.

Otterscan runs beside Explore at `https://evm-<chainId>-otter.valve.city`. All
four answered 200 (request).

Test files: web tests are in `packages/web/src/__tests__`, API tests in
`packages/api/tests`. API unit tests run with `npm run test:unit`. The API
`npm run test` script runs only `tests/integration.test.ts`, which needs a live
server and a live node.

## Explorer

```
Feature                         Status   How      Chains
Explorer home (feeds, gas)      live     request  all 4
Transaction detail              live     request  all 4
Address page                    live     request  all 4, plus an all-chain view
Token page                      live     request  all 4, plus an all-chain view
Block page                      live     request  all 4, plus an all-chain view
Token holdings (portfolio)      partial  request  all 4, native balance only
Mempool                         live     request  1 and 369 checked
Search and command palette      live     request  all chains (resolve)
Etherscan-compatible API        live     request  all 4
Gas oracle                      live     request  all 4
```

- Routes: `/explorer`, `/tx/:hash`, `/address/:address`, `/token/:address`,
  `/block/:id`, `/mempool`, `/`, each also under `/eip155/:ref/`. Only the
  address, token, and block routes render every chain when the URL has no chain.
- Endpoints: `GET /api/latest/summary`, `/api/blocks`, `/api/txs/recent`,
  `/api/tx/:hash`, `/api/tx/:hash/decode`, `POST /api/tx/:hash/from-raw`,
  `/api/address/:address`, `/api/address/:address/txs`,
  `/api/address/:address/tokens`, `/api/token/:address/meta`,
  `/api/contract/:address`, `/api/block/:numberOrHash`,
  `/api/chifra/transfers`, `/api/multichain/address/:address`,
  `/api/multichain/address/:address/activity`, `/api/multichain/block/:number`,
  `/api/resolve`, `/api/portfolio/holdings`, `/api/mempool/pending`,
  `/api/gas/oracle`, `/api/signatures/:selector`, `POST /api/signatures/batch`,
  and `/api?module=...&action=...`.
- Web: `packages/web/src/components/explorer/ExplorerPanel.tsx` (picks the view),
  `ExplorerHome.tsx`, `TxDetail.tsx`, `AddressView.tsx`,
  `MultiChainAddressView.tsx`, `BlockView.tsx`, `BlockHeightView.tsx`,
  `ContractView.tsx`, `GasOracleWidget.tsx`;
  `packages/web/src/components/mempool/MempoolView.tsx`;
  `packages/web/src/components/Landing.tsx`;
  `packages/web/src/components/AppShell/CommandPalette.tsx`;
  `packages/web/src/components/workspace/PortfolioPanel.tsx`.
- API: `packages/api/src/routes/explorer.ts`, `latest.ts`, `chifra.ts`,
  `multichain/index.ts`, `resolve.ts`, `portfolio.ts`, `mempool.ts`, `gas.ts`,
  `signatures.ts`, `etherscan.ts`; services in `services/explorer/`,
  `services/chifra/`, `services/multichain/`, `services/resolve/`,
  `services/portfolio/`, `services/mempool.ts`, `services/gasOracle.ts`.
- Holdings: the request for chain 369 returned `"holdings":[]` and
  `"indexed":false`. Without `HOLDINGS_GRAPHQL_URL` the page shows only the
  native balance, never the token list.
- `/api/block/latest` returns 400 "Invalid block number or hash". The block
  endpoint takes only a number or a hash.
- Mempool reads `txpool_content` from the node. I checked chains 1 and 369 only.
- Open from progress.txt: the command palette's storage link has no chain.
- Tests: all of these have web tests. The API has no unit test for the mempool
  service. `explorerTxDecode` and `gasOracleWire` need a live API on port 10100.

## Debugger

```
Feature                         Status                     How      Chains
Call tree                       closed on the public site  request  369 full; others as the node allows
Step debugger (opcodes)         closed on the public site  code     same
Gas profiler                    closed on the public site  code     same
Inner-revert mark (own node)    partial                    code     any chain with a user node set
```

- Routes: `/debugger`, `/debugger/:txHash`, `/debugger/:txHash/:tab`.
- Endpoints: `GET /api/debug/tx/:hash/trace`, `/api/debug/tx/:hash/opcodes`,
  `/api/debug/tx/:hash/opcodes/detail`, `/api/debug/tx/:hash/gas-profile`,
  `POST /api/debug/trace`. All return 403. The trace endpoint returned 403
  (request).
- Web: `packages/web/src/components/debugger/DebuggerView.tsx`,
  `StepDebugger.tsx`, `GasProfiler.tsx`, `SoliditySourceViewer.tsx`;
  `packages/web/src/lib/visitorError.ts` words the refusal;
  `packages/web/src/lib/byoInnerCalls.ts` traces in the browser against the
  user's own node.
- API: `packages/api/src/routes/debugger.ts`; `services/tracer/`
  (`traceTransaction.ts`, `traceOpcodes.ts`, `opcodeDetail.ts`, `cache.ts`,
  `anvilFallback.ts`), `services/gasProfiler/`, `services/sourceMap/`.
- Pending: `GET /api/debug/tx/:hash/trace` is about to open publicly, with the
  fork fallback off. The fallback needs `anvil`, which the image does not have.
- `DEBUG_RPC_URL` applies to chain 369 only. Every other chain traces against
  its plain RPC address, so the debugger is only as good as that node.
- The inner-revert mark has only unit tests. No one has checked it against a
  real node (progress.txt, 2026-12-17).
- Tests: web tests are broad. API: `debugRpc`, `traceCacheChainScope`,
  `gasProfiler`, plus integration cases 17 to 20 (live server).

## Simulation

```
Feature                   Status                     How      Chains
Single simulation         closed on the public site  code     all 4 in code
Bundle simulation         live (gate gap)            request  all 4 in code
Fork simulation           closed on the public site  code     all 4 in code, needs anvil
Transaction builder       closed on the public site  code     all 4 in code
```

- Routes: `/simulate`, `/bundle`, `/fork`, `/build`.
- Endpoints: `POST /api/simulate`, `POST /api/simulate/fork`,
  `POST /api/simulate/from-hash`, `POST /api/simulate-bundle`.
- Web: `packages/web/src/pages/SimulationPage.tsx`,
  `components/SimulationForm.tsx`, `SimulationResult.tsx`, `StateOverrides.tsx`,
  `BundleSimulator.tsx`, `ForkSimulator.tsx`, `TransactionBuilder.tsx`.
- API: `packages/api/src/routes/simulate.ts`, `simulateBundle.ts`,
  `forkSimulate.ts`; `services/simulator/`, `services/forkSimulator/`,
  `services/forkManager.ts`, `services/spawnAnvil.ts`.
- Bundle: the 403 pattern does not cover `/api/simulate-bundle`, so the bundle
  page reaches the app. A GET reached the app's 404 (request). I sent no POST,
  so I did not see a bundle run. Each bundle is up to 50 transactions, and each
  runs `eth_call` and a gas estimate. Decide whether this is meant to be open.
- The transaction builder sends its transaction to `/api/simulate/fork`, so it
  is closed too.
- Fork simulation also needs `anvil`. It would fail on this image even if the
  gate opened.
- Tests: web tests exist for all four. The API has no unit test for any of
  them. Integration cases 1 to 4 cover single and bundle (live server).

## Virtual testnets

```
Feature            Status                     How      Chains
Virtual testnets   closed on the public site  request  all 4 in code, needs anvil
```

- Route: `/testnets`.
- Endpoints: `POST /api/testnets`, `GET /api/testnets`, `GET/DELETE
  /api/testnets/:id`, `POST /api/testnets/:id/snapshot`, `/revert`, `/fund`,
  `/mine`, `/time-travel`, `/rpc`. `GET /api/testnets` returned 403.
- Web: `packages/web/src/components/testnets/TestNetDashboard.tsx`,
  `CreateForkDialog.tsx`, `ForkControls.tsx`.
- API: `packages/api/src/routes/testnets.ts`, `services/forkManager.ts`,
  `services/forkClient.ts`, `services/spawnAnvil.ts`.
- Even with the gate open it would fail: the image has no `anvil`.
- Tests: nine web test files (`testnets.*`). No API unit test. Integration
  cases 15 and 16 need a live server and `anvil`.

## Alerts and monitoring

```
Feature                         Status                     How      Chains
Server alerts (dashboard)       closed on the public site  request  all 4
Alert websocket feed            live, not gated            request  all 4
Browser watch rules             live                       code     all 4
```

- Routes: `/monitoring` (server alerts). Watch rules live inside a workspace
  (`/workspace/:id`), and their notices show on every page.
- Endpoints: `POST/GET /api/alerts`, `GET/PUT/DELETE /api/alerts/:id`,
  `GET /api/alerts/:id/history`, `POST /api/alerts/:id/test`; websocket
  `/ws/alerts`. `GET /api/alerts` returned 403. A websocket upgrade to
  `/ws/alerts` returned 101: the feed is open, because the gate covers only
  `/api/` paths. `App.tsx` opens it on every page, and a client with no
  subscription receives every alert event.
- Web: `packages/web/src/components/monitoring/AlertDashboard.tsx`,
  `AlertBuilder.tsx`, `AlertHistory.tsx`; `hooks/useAlertWebSocket.ts`;
  `components/watcher/WatchNotifications.tsx`, `RuleWatcher.tsx`;
  `components/workspace/watcher/WatchRulesPanel.tsx`; `lib/watcher/`.
- API: `packages/api/src/routes/alerts.ts`, `services/monitor/`,
  `services/notifier/`, `services/wsServer.ts`.
- The monitor still starts at boot in production. With the endpoints closed,
  no one can add an alert.
- Watch rules run in the browser. They poll the open explorer endpoints, or the
  user's own node.
- Open from progress.txt: alerts have no owner, and the list returns Telegram
  bot tokens. A failed webhook is not retried. `matchFailedTx` can miss a
  failed transaction.
- Tests: web tests for both. API: `alertChainScope`, `monitorLostAlerts`,
  `monitorMultichain`, `monitorHealth`, integration cases 9 to 14.

## Web3 Actions

```
Feature        Status      How      Chains
Web3 Actions   not wired   request  -
```

- Removed from the code on 2026-10-17. No web route, no API route.
- `/api/actions` returned 503 (request).
- Test: `packages/api/tests/unit/actionsRemoved.test.ts` pins the removal.

## Contracts

```
Feature                       Status                     How      Chains
Verified source               live                       request  all 4
Source map (debugger lines)   live                       code     all 4
Verify a contract             live                       code     all 4 (Sourcify)
Storage layout (verified)     live                       request  all 4
Decompiler (unverified)       not wired                  request  -
Contract diff                 live                       code     all 4
Analysis (Slither)            closed on the public site  code     -
```

- Routes: `/storage`, `/verify`, `/diff`; source shows on the address page and
  in the debugger.
- Endpoints: `GET /api/source/:address`, `POST /api/source/:address/map`,
  `GET /api/source/:address/storage-layout`, `POST /api/source/:address/analyze`
  (503), `POST /api/diff`, and verify through
  `/api?module=contract&action=verifysourcecode`.
- Web: `packages/web/src/components/StorageLayoutViewer.tsx`,
  `VerifyContract.tsx`, `ContractDiff.tsx`,
  `components/debugger/SlitherFindingsPanel.tsx`,
  `components/explorer/ContractView.tsx`.
- API: `packages/api/src/routes/source.ts`, `diff.ts`,
  `etherscan/verifyShim.ts`; `services/sourceCode/` (Sourcify first, Blockscout
  as fallback), `services/solcCompiler/`, `services/decompiler/`,
  `services/slither/`.
- Storage layout: a Solidity 0.6 contract returned a layout (200). WETH, built
  with Solidity 0.4.19, returned 404 "compiler may be too old".
- Decompiler: the same 404 says "Heimdall isn't installed on this server". Every
  unverified contract gets no layout in production.
- Analysis: Caddy answers 503, and the image would also need Docker for
  Slither.
- Verify and diff are POST only, so I did not send a request.
- Tests: web tests for all. API: `sourcify`, `sourceCode`, `sourceMap`,
  `layoutCache`, `heimdallCacheKey`, `heimdallParseDecompiled`,
  `slitherParseOutage`, `etherscanContract`. No API test for `POST /api/diff`.

## Workspace and sign-in

```
Feature                     Status   How      Chains
Workspaces (in browser)     live     code     all 4
Wallet sign-in              live     request  -
Workspace sync to server    live     request  -
Settings                    live     code     all 4
Drafts and UI gallery       live     code     -
```

- Routes: `/workspace`, `/workspace/:id`, `/settings`, `/drafts/*`, `/ui`.
- Settings holds the user's own node addresses, the testnet toggle, and the
  time format.
- Endpoints: `GET /api/auth/nonce` (200), `POST /api/auth/verify`,
  `POST /api/auth/logout`, `GET/PUT/DELETE /api/workspaces/sync`
  (GET returned 401 "Not signed in").
- Web: `packages/web/src/components/workspace/WorkspaceList.tsx`,
  `WorkspaceDetail.tsx`, `components/wallet/WalletConnectButton.tsx`,
  `WorkspaceSyncStatus.tsx`, `hooks/useWorkspaceSync.ts`,
  `lib/workspace/syncClient.ts`, `components/settings/SettingsPanel.tsx`,
  `components/drafts/DraftsIndex.tsx`, `components/gallery/ComponentGallery.tsx`.
- API: `packages/api/src/routes/auth.ts`, `workspaceSync.ts`,
  `services/auth/`, `services/workspaceBlobs.ts`.
- Workspaces live in IndexedDB. Sync is optional and needs a wallet signature.
- I did not sign in, so I did not see a full sync round trip.
- `/drafts` and `/ui` are internal pages, but the sidebar links them.
- Tests: many web tests. API: `sessions`, `nonceStore`. The two integration
  files `tests/auth.integration.test.ts` and
  `tests/workspaceSync.integration.test.ts` are run by no script.

## Network health

```
Feature                   Status   How      Chains
Network health            live     request  all 4
Network health per block  live     code     all 4
```

- Routes: `/network-health`, `/network-health/block/:number`.
- Endpoints: `GET /api/network-health` (200 for 369),
  `GET /api/network-health/block/:number`.
- Web: `packages/web/src/pages/NetworkHealthPage.tsx`,
  `NetworkHealthBlockPage.tsx`, `components/networkHealth/`,
  `lib/byoNetworkHealth.ts` (own-node path).
- API: `packages/api/src/routes/networkHealth.ts`, `services/networkHealth/`.
  The web imports the pure compute from the API package by alias.
- Tests: about ten web files; API `networkHealth/cache`, `networkHealth/compute`,
  `networkHealthWarmup`.

## Software development kit package

```
Feature                  Status   How      Chains
@valve-tech/trace-sdk    live     request  chain-agnostic
```

- npm has version 0.4.0, last changed 2026-05-24. The source is also 0.4.0.
- Two commits have touched `packages/sdk/src` since that publish, so npm is
  behind the source.
- Code: `packages/sdk/src/` (loaders, traversal, parsers, risks, storage,
  components, templates, widgets, hooks).
- Tests: `packages/sdk/tests/`, with a 100 percent coverage gate.
- Never bump the version or push a tag by hand (see the publishing memory).

## Coverage gaps at a glance

```
Feature                   Web tests  API tests
Mempool                   yes        none
Single simulation         yes        integration only
Bundle simulation         yes        integration only
Fork simulation           yes        none
Transaction builder       yes        none
Virtual testnets          yes        integration only (needs anvil)
Contract diff             yes        none
Sign-in and sync          yes        unit; integration files never run
```

No workflow runs the API or web tests before the image is published
(progress.txt, 2026-12-19).

## Gaps worth fixing

Ranked by value to a visitor, then by risk.

1. Decide on `/api/simulate-bundle`. The 403 rule misses it, so any visitor can
   start up to 50 simulations a request. Close it in Caddy, or open it on
   purpose and add a rate limit. One line either way.
2. Ship the call tree (the pending change). The debugger is the only part of
   the "debug" promise that a visitor can reach, and today it is a dead page.
3. Set `HOLDINGS_GRAPHQL_URL` in production. Token holdings show only the
   native balance on every chain.
4. Hide or label the closed pages in the sidebar. Simulate, Fork Sim, Build Tx,
   TestNets, and Monitoring all show in the menu and then refuse.
5. Add `heimdall` to the image, or remove the decompiler message that tells the
   visitor how to install it. Every unverified contract has no storage layout.
6. Run the API unit tests and web tests in the image workflow before publish.
7. Close `/ws/alerts` in Caddy, or stop opening it on every page. It is the
   one alert surface the gate misses, and it sends every alert event to every
   client. Today no one can add an alert, so the risk is old rows only.
8. Add API unit tests for mempool, simulation, fork, testnets, and diff, and
   wire the two integration files into a script.
9. Publish the software development kit if the two newer commits matter to
   consumers.
10. Give the command palette's storage link its chain.
