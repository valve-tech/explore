import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Icon } from "@iconify/react";
import { fetchPending, type PendingTx } from "../../api/mempool";
import { useActiveChainId } from "../../lib/activeChain";
import { ExplorerLink } from "../explorer/ExplorerLink";
import { Badge } from "../primitives/Badge";
import { Dropdown } from "../primitives/Dropdown";
import { EmptyState } from "../primitives/EmptyState";
import { MiddleTruncate } from "../primitives/MiddleTruncate";
import { Skeleton } from "../primitives/Skeleton";
import { useHoldWhileHovered } from "../primitives/useHoldWhileHovered";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { Tooltip } from "../primitives/Tooltip";
import { TrackedTxPanel } from "./TrackedTxPanel";
import { useTrackedTxs } from "../../hooks/useTrackedTxs";
import { toggleTrack } from "../../lib/trackedTxs";
import { scanPath, type ScanKind } from "../../lib/scanRoutes";
import { gweiDisp } from "./MempoolView/formatters";
import {
  distinctTypes,
  filterAndSortPending,
  type SortKey,
} from "./MempoolView/sort";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "rank", label: "node order" },
  { key: "tip", label: "priority tip ↓" },
  { key: "cap", label: "fee cap ↓" },
  { key: "nonce", label: "nonce ↑" },
];

const TYPE_LABEL: Record<string, string> = {
  legacy: "Legacy",
  eip2930: "EIP-2930",
  eip1559: "EIP-1559",
  eip4844: "Blob (4844)",
  eip7702: "EIP-7702",
};

export default function MempoolView() {
  const navigate = useNavigate();
  const chainId = useActiveChainId();
  // The mempool view is always scoped to one chain (see the query below), so
  // this jump carries that chain instead of a bare path that would cost a
  // needless resolve+redirect back to the chain the user is already on.
  const onNavigate = (t: { type: string; value: string }) => {
    const kinds = ["tx", "block", "address", "contract"] as const;
    const kind: ScanKind = kinds.includes(t.type as ScanKind) ? (t.type as ScanKind) : "address";
    navigate(scanPath(kind, t.value, chainId));
  };

  const { data, status, error } = useQuery({
    queryKey: ["mempool-pending", chainId],
    queryFn: () => fetchPending(chainId),
    refetchInterval: 5_000,
    staleTime: 4_000,
  });

  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [typeFilter, setTypeFilter] = useState<Set<string>>(new Set());

  // Distinct tx-types present, for the filter chips.
  const presentTypes = useMemo(
    () => distinctTypes(data?.transactions ?? []),
    [data],
  );

  const filtered = useMemo(
    () =>
      filterAndSortPending(data?.transactions ?? [], {
        search,
        typeFilter,
        sortKey,
      }),
    [data, search, sortKey, typeFilter],
  );

  // The list re-ranks every 5 s. Hold it still while the reader points at it.
  const { shown: rows, holding, bind: holdBind } = useHoldWhileHovered(filtered);

  const isMobile = useIsMobile();
  const showList = status === "pending" || (status === "success" && filtered.length > 0);

  const toggleType = (t: string) => {
    setTypeFilter((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  // Tracked-tx wiring: a lookup for the pin toggle state, plus the live pending
  // set + completeness flag the tracker uses to tell pending from dropped.
  const tracked = useTrackedTxs();
  const trackedSet = useMemo(
    () => new Set(tracked.map((t) => t.hash.toLowerCase())),
    [tracked],
  );
  const pendingHashes = useMemo(
    () => new Set((data?.transactions ?? []).map((t) => t.hash.toLowerCase())),
    [data],
  );

  return (
    <div className="space-y-stack">
      <TrackedTxPanel
        pendingHashes={pendingHashes}
        mempoolComplete={data ? !data.truncated : false}
        onNavigate={onNavigate}
      />

      {/* Header */}
      <div className="card p-2 sm:p-4 flex items-center justify-between">
        <div className="flex items-center gap-inline">
          <Icon
            icon="heroicons:queue-list"
            className="w-4 h-4 theme-accent"
          />
          <h2
            className="text-sm font-semibold theme-text"
          >
            Mempool
          </h2>
          <span className="text-[11px] theme-text-muted">
            pending, ordered by effective priority tip
          </span>
        </div>
        {/* Counts placeholder: the header wraps on a phone, so the counts
            arriving late would push the list down. */}
        {!data && <Skeleton className="h-4 w-36" />}
        {data && (
          <div
            className="flex items-center gap-row text-xs font-mono theme-text-secondary"
          >
            {holding && (
              <span className="inline-flex items-center gap-tight theme-text-muted font-sans">
                <Icon icon="heroicons:pause" className="w-3.5 h-3.5" aria-hidden />
                paused
              </span>
            )}
            <span>{data.pendingCount.toLocaleString()} pending</span>
            <span className="theme-text-muted">
              {data.queuedCount.toLocaleString()} queued
            </span>
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        {/* Toolbar from the first paint, so it never pushes the rows down. */}
        {(status === "pending" || (status === "success" && data.transactions.length > 0)) && (
          <Toolbar
            search={search}
            onSearch={setSearch}
            sortKey={sortKey}
            onSort={setSortKey}
            presentTypes={presentTypes}
            typeFilter={typeFilter}
            onToggleType={toggleType}
            showing={filtered.length}
            total={data?.transactions.length ?? 0}
            loading={status === "pending"}
          />
        )}

        {status === "error" && (
          <div className="p-8 text-center text-sm theme-danger">
            {error instanceof Error ? error.message : "Failed to load mempool"}
          </div>
        )}
        {status === "success" && data.transactions.length === 0 && (
          <EmptyState
            icon="heroicons:check-circle"
            title="No pending transactions"
            subtitle="The mempool is clear right now. New pending txs appear here within a few seconds."
          />
        )}
        {status === "success" &&
          data.transactions.length > 0 &&
          filtered.length === 0 && (
            <EmptyState
              icon="heroicons:funnel"
              title="No transactions match your filters"
              subtitle="Try clearing the search or type filters."
            />
          )}
        {showList && isMobile && (
          // Phone: one fixed-height card per transaction, so a re-rank swaps
          // cards in place instead of moving the page.
          <ul aria-busy={status === "pending"} {...holdBind}>
            {status === "pending" && <li className="sr-only">Loading pending transactions…</li>}
            {status === "pending" && <SkeletonCards />}
            {rows.map((tx, i) => (
              <li key={tx.hash} className="bs-t-muted p-2 sm:p-4 flex flex-col gap-tight">
                <div className="flex items-center gap-inline min-w-0">
                  <PinButton
                    hash={tx.hash}
                    tracked={trackedSet.has(tx.hash.toLowerCase())}
                  />
                  <span className="num text-xs theme-text-muted">{i + 1}</span>
                  <ExplorerLink
                    target={{ type: "tx", value: tx.hash }}
                    onNavigate={onNavigate}
                    className="min-w-0 font-mono text-xs hover:underline cursor-pointer theme-accent"
                  >
                    <MiddleTruncate value={tx.hash} copyable={false} phone="clip" className="font-mono text-xs theme-accent" />
                  </ExplorerLink>
                  <Badge
                    variant={tx.type === "eip1559" ? "info" : "neutral"}
                    className="ml-auto shrink-0 whitespace-nowrap"
                  >
                    {TYPE_LABEL[tx.type] ?? tx.type}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-inline min-w-0">
                  <span className="flex items-center gap-inline min-w-0">
                    <span className="text-xs theme-text-muted">From</span>
                    <ExplorerLink
                      target={{ type: "address", value: tx.from }}
                      onNavigate={onNavigate}
                      className="min-w-0 font-mono text-xs hover:underline cursor-pointer theme-accent"
                    >
                      <MiddleTruncate value={tx.from} copyable={false} phone="clip" className="font-mono text-xs theme-accent" />
                    </ExplorerLink>
                  </span>
                  <span className="num text-xs shrink-0 theme-text-secondary">
                    <span className="theme-text-muted">nonce </span>
                    {tx.nonce.toLocaleString()}
                  </span>
                </div>
                {/* The gas readout needs the whole line: tip and cap run to
                    40 characters on PulseChain. */}
                <div className="truncate text-xs">
                  <GasCell tx={tx} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {showList && !isMobile && (
          // The table scrolls sideways in its own box on a phone; the page never does.
          <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm" aria-busy={status === "pending"} {...holdBind}>
            {status === "pending" && <caption className="sr-only">Loading pending transactions…</caption>}
            <thead>
              <tr className="theme-secondary-bg">
                {["", "#", "Tx Hash", "From", "Nonce", "Type", "Gas (tip / cap)"].map(
                  (h, idx) => (
                    <th
                      key={h || `col-${idx}`}
                      className="text-left px-3 py-2.5 text-xs font-medium whitespace-nowrap theme-text-secondary"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {/* Placeholder rows at the real row height, so the table does
                  not grow from a one-line message when the data lands. */}
              {status === "pending" && <SkeletonRows />}
              {rows.map((tx, i) => (
                <tr key={tx.hash} className="bs-t-muted hover:opacity-80">
                  <td className="pl-3 pr-0 py-2 w-7">
                    <PinButton
                      hash={tx.hash}
                      tracked={trackedSet.has(tx.hash.toLowerCase())}
                    />
                  </td>
                  <td
                    className="px-3 py-2 text-xs font-mono tabular-nums theme-text-muted"
                  >
                    {i + 1}
                  </td>
                  <td className="px-3 py-2">
                    <ExplorerLink
                      target={{ type: "tx", value: tx.hash }}
                      onNavigate={onNavigate}
                      className="font-mono text-xs hover:underline cursor-pointer theme-accent"
                    >
                      <MiddleTruncate value={tx.hash} copyable={false} className="font-mono text-xs theme-accent" />
                    </ExplorerLink>
                  </td>
                  <td className="px-3 py-2">
                    <ExplorerLink
                      target={{ type: "address", value: tx.from }}
                      onNavigate={onNavigate}
                      className="font-mono text-xs hover:underline cursor-pointer theme-accent"
                    >
                      <MiddleTruncate value={tx.from} copyable={false} className="font-mono text-xs theme-accent" />
                    </ExplorerLink>
                  </td>
                  <td
                    className="px-3 py-2 font-mono text-xs tabular-nums theme-text-secondary"
                  >
                    {tx.nonce.toLocaleString()}
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant={tx.type === "eip1559" ? "info" : "neutral"}>
                      {TYPE_LABEL[tx.type] ?? tx.type}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <GasCell tx={tx} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </div>
  );
}

/** Ten rows the height of a real one (the pin button sets it: 24px + py-2). */
function SkeletonRows() {
  const widths = ["w-6", "w-5", "w-40", "w-32", "w-10", "w-16", "w-24"];
  return (
    <>
      {Array.from({ length: 10 }, (_, r) => (
        <tr key={r} className="bs-t-muted">
          {widths.map((w, c) => (
            <td key={c} className="px-3 py-2">
              <Skeleton className={`h-6 ${w}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** Ten phone cards the height of a real one: a 24px line and two 16px lines. */
function SkeletonCards() {
  return (
    <>
      {Array.from({ length: 10 }, (_, r) => (
        <li key={r} className="bs-t-muted p-2 sm:p-4 flex flex-col gap-tight">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-4 w-64" />
        </li>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Toolbar                                                            */
/* ------------------------------------------------------------------ */

/** Pin/unpin a tx for lifecycle tracking. Filled icon when tracked. */
function PinButton({ hash, tracked }: { hash: string; tracked: boolean }) {
  return (
    <Tooltip label={tracked ? "Stop tracking" : "Track this transaction"}>
      <button
        onClick={() => toggleTrack(hash)}
        aria-label={tracked ? "Stop tracking" : "Track this transaction"}
        aria-pressed={tracked}
        className="flex items-center justify-center w-6 h-6 transition-opacity hover:opacity-100"
        style={{
          color: tracked ? "var(--color-accent)" : "var(--color-text-muted)",
          opacity: tracked ? 1 : 0.6,
          backgroundColor: "transparent",
        }}
      >
        <Icon
          icon={tracked ? "heroicons:map-pin-solid" : "heroicons:map-pin"}
          className="w-3.5 h-3.5"
        />
      </button>
    </Tooltip>
  );
}

/** Gas readout split out from the type column: tip / cap, or legacy price. */
function GasCell({ tx }: { tx: PendingTx }) {
  const tip = gweiDisp(tx.maxPriorityFeePerGas);
  const cap = gweiDisp(tx.maxFeePerGas);
  const legacy = gweiDisp(tx.gasPrice);

  if (tip != null || cap != null) {
    return (
      <span className="font-mono text-xs tabular-nums theme-text-secondary">
        <span className="theme-text-muted">tip </span>
        {tip ?? "—"}
        <span className="theme-text-muted"> / cap </span>
        {cap ?? "—"}
        <span className="theme-text-muted"> gwei</span>
      </span>
    );
  }
  if (legacy != null) {
    return (
      <span className="font-mono text-xs tabular-nums theme-text-secondary">
        {legacy}
        <span className="theme-text-muted"> gwei</span>
      </span>
    );
  }
  return <span className="theme-text-muted">—</span>;
}

function Toolbar({
  search,
  onSearch,
  sortKey,
  onSort,
  presentTypes,
  typeFilter,
  onToggleType,
  showing,
  total,
  loading,
}: {
  search: string;
  onSearch: (v: string) => void;
  sortKey: SortKey;
  onSort: (k: SortKey) => void;
  presentTypes: string[];
  typeFilter: Set<string>;
  onToggleType: (t: string) => void;
  showing: number;
  total: number;
  /** Before the first answer: chip placeholders hold the row's height. */
  loading: boolean;
}) {
  return (
    <div className="bs-b-muted">
      <div className="flex items-center gap-row px-3 py-2.5 flex-wrap">
        <div
          className="flex items-center gap-inline w-full sm:flex-1 sm:min-w-[180px] px-2.5 py-1.5"
          style={{
            backgroundColor: "var(--color-bg-input)",
            boxShadow: "inset 0 0 0 1px var(--color-border-muted)",
          }}
        >
          <Icon
            icon="heroicons:magnifying-glass"
            className="w-3.5 h-3.5 theme-text-muted"
          />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="from address or tx hash…"
            className="bare-input flex-1 min-w-0 bg-transparent outline-none text-xs font-mono theme-text"
          />
        </div>

        <div
          className="flex items-center gap-inline text-[11px] theme-text-muted"
        >
          sort
          <Dropdown<SortKey>
            value={sortKey}
            onChange={onSort}
            ariaLabel="Sort transactions"
            align="right"
            options={SORTS.map((s) => ({ value: s.key, label: s.label }))}
          />
        </div>
      </div>

      {/* Always rendered, even for one type, so the row never pops in. */}
      <div className="flex items-center gap-inline px-3 pb-2.5 flex-wrap">
        <span className="text-[11px] theme-text-muted">
          type
        </span>
        {loading && (
          <>
            <Skeleton className="h-[19px] w-14" />
            <Skeleton className="h-[19px] w-16" />
          </>
        )}
        {presentTypes.map((t) => {
          const active = typeFilter.has(t);
          return (
            <button
              key={t}
              onClick={() => onToggleType(t)}
              className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 transition-colors"
              style={{
                backgroundColor: active
                  ? "var(--color-accent-muted)"
                  : "var(--color-bg-tertiary)",
                color: active
                  ? "var(--color-accent)"
                  : "var(--color-text-muted)",
              }}
            >
              {TYPE_LABEL[t] ?? t}
            </button>
          );
        })}
        <span
          className={`ml-auto text-[11px] font-mono theme-text-muted ${loading ? "invisible" : ""}`}
        >
          showing {showing.toLocaleString()} of {total.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
