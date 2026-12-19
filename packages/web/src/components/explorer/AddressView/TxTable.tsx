import type { AddressTransaction } from "../../../api/explorer";
import { formatPLS } from "../format";
import { useActiveChainId } from "../../../lib/activeChain";
import { chainSymbol } from "../../../lib/chains";
import Timestamp from "../../primitives/Timestamp";
import type { AddressNavTarget } from "./TransactionsTab";
import TxRowActions from "../TxRowActions";
import { ExplorerLink } from "../ExplorerLink";
import { TxGasInfo } from "../TxGasInfo";
import { MethodName } from "../MethodName";
import { Tooltip } from "../../primitives/Tooltip";
import { MiddleTruncate } from "../../primitives/MiddleTruncate";
import { ResolvedAmount } from "../../primitives/ResolvedAmount";
import { DataTable, type Column } from "../../primitives/DataTable";
import { RelationIcons } from "./RelationIcons";
import { Icon } from "@iconify/react";
import type { ReactNode } from "react";
import { useInnerRevertMarks } from "./useInnerRevertMarks";

const INNER_REVERT_LABEL = "Succeeded, but an inner call reverted";

interface Props {
  txs: AddressTransaction[];
  ownerAddress: string;
  onNavigate: (target: AddressNavTarget) => void;
}

export function TxTable({ txs, ownerAddress, onNavigate }: Props) {
  const chainId = useActiveChainId();
  const symbol = chainSymbol(chainId);
  const innerReverts = useInnerRevertMarks(txs, chainId);

  const columns: Column<AddressTransaction>[] = [
    {
      key: "hash",
      header: "Tx Hash",
      primary: true,
      cell: (tx) => (
        <LinkButton target={{ type: "tx", value: tx.hash }} onNavigate={onNavigate}>
          <MiddleTruncate value={tx.hash} copyable={false} phone="clip" className="font-mono text-xs theme-accent" />
        </LinkButton>
      ),
    },
    {
      key: "relation",
      header: "Role",
      cell: (tx) => (
        <RelationIcons relations={tx.relations} hash={tx.hash} ownerAddress={ownerAddress} />
      ),
    },
    {
      key: "block",
      header: "Block",
      cell: (tx) => (
        <LinkButton target={{ type: "block", value: tx.blockNumber }} onNavigate={onNavigate}>
          {Number(tx.blockNumber).toLocaleString()}
        </LinkButton>
      ),
    },
    {
      key: "age",
      header: "Age",
      cell: (tx) => (
        <span className="text-xs whitespace-nowrap theme-text-secondary">
          <Timestamp ts={tx.timeStamp} />
        </span>
      ),
    },
    {
      key: "from",
      header: "From",
      cell: (tx) => (
        <LinkButton target={{ type: "address", value: tx.from }} onNavigate={onNavigate}>
          <MiddleTruncate value={tx.from} copyable={false} phone="clip" className="font-mono text-xs theme-accent" />
        </LinkButton>
      ),
    },
    {
      key: "to",
      header: "To",
      cell: (tx) => <ToCell tx={tx} ownerAddress={ownerAddress} onNavigate={onNavigate} />,
    },
    {
      key: "method",
      header: "Method",
      cell: (tx) => <MethodCell tx={tx} />,
    },
    {
      key: "value",
      header: "Value",
      cell: (tx) => (
        <span className="font-mono text-xs whitespace-nowrap theme-text">
          <ResolvedAmount formatted={formatPLS(tx.valuePLS, symbol)} />
        </span>
      ),
    },
    {
      key: "gas",
      header: "Gas / Type",
      cell: (tx) => (
        <TxGasInfo
          type={tx.type}
          gasPrice={tx.gasPrice}
          maxFeePerGas={tx.maxFeePerGas}
          maxPriorityFeePerGas={tx.maxPriorityFeePerGas}
          gasUsed={tx.gasUsed}
        />
      ),
    },
    {
      key: "status",
      header: "Status",
      // A failure gets a red mark; a success with an inner revert gets amber.
      // A clean success gets nothing: a column of green dots says nothing.
      cell: (tx) => statusMark(tx, innerReverts.get(tx.hash) === true),
    },
    {
      key: "actions",
      header: "",
      hideLabelOnCard: true,
      cell: (tx) => {
        const isCreation = !tx.to || tx.to === "0x";
        return <TxRowActions hash={tx.hash} contractAddress={isCreation ? null : tx.to} compact />;
      },
    },
  ];

  const cell = (key: string, tx: AddressTransaction) =>
    columns.find((column) => column.key === key)?.cell(tx);

  return (
    <DataTable
      columns={columns}
      rows={txs}
      rowKey={(tx, i) => `${tx.hash}-${i}`}
      emptyLabel="No transactions"
      compactRow={(tx) => <CompactRow tx={tx} cell={cell} />}
    />
  );
}

/**
 * One transaction on a phone: five fixed lines, so every row has the same
 * height whatever its values. It draws the table's own cells, and the status
 * mark takes space only when there is one.
 */
function CompactRow({
  tx,
  cell,
}: {
  tx: AddressTransaction;
  cell: (key: string, tx: AddressTransaction) => ReactNode;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-inline h-5 min-w-0">
        <span className="flex items-center gap-inline min-w-0">
          {cell("status", tx)}
          {cell("hash", tx)}
        </span>
        <span className="shrink-0">{cell("age", tx)}</span>
      </div>
      <div className="flex items-center justify-between gap-row h-5 min-w-0">
        <span className="flex-1 min-w-0">{cell("method", tx)}</span>
        <span className="shrink-0">{cell("value", tx)}</span>
      </div>
      <div className="flex items-center gap-inline h-5 min-w-0">
        {cell("from", tx)}
        <Icon icon="heroicons:arrow-right" className="w-3 h-3 shrink-0 theme-text-muted" aria-label="to" />
        {cell("to", tx)}
      </div>
      <div className="flex items-center justify-between gap-inline h-5 min-w-0">
        <span className="text-xs theme-text-muted">block {cell("block", tx)}</span>
        {cell("gas", tx)}
      </div>
      <div className="flex items-center justify-between gap-inline h-6 min-w-0">
        {cell("relation", tx) ?? <span />}
        {cell("actions", tx)}
      </div>
    </>
  );
}

/**
 * The status mark for one row. Failed wins over an inner revert, which is only
 * ever read for a successful row.
 */
export function statusMark(tx: AddressTransaction, innerReverted: boolean): ReactNode {
  if (tx.isError !== "0") {
    return (
      <Tooltip label="Failed: the transaction reverted">
        <span className="inline-flex theme-danger" aria-label="Failed">
          <Icon icon="heroicons:x-circle" className="w-4 h-4" aria-hidden />
        </span>
      </Tooltip>
    );
  }
  if (!innerReverted) return null;
  return (
    <Tooltip label={INNER_REVERT_LABEL}>
      <span className="inline-flex theme-warning" aria-label={INNER_REVERT_LABEL}>
        <Icon icon="heroicons:exclamation-triangle" className="w-4 h-4" aria-hidden />
      </span>
    </Tooltip>
  );
}

/**
 * The signature stays on one line and clips: `w-0 min-w-full` lets it fill the
 * column without widening it. A long signature used to push Value, Gas and
 * Status out of view.
 */
function MethodCell({ tx }: { tx: AddressTransaction }) {
  if (!tx.functionName) {
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded theme-success-bg theme-success">
        Transfer
      </span>
    );
  }
  const label = methodLabel(tx.functionName);
  const name = (
    <span className="min-w-0 truncate">
      <MethodName label={label} selector={tx.methodId} candidates={tx.functionCandidates} />
    </span>
  );
  const fit = "w-0 min-w-full";
  // A guessed name opens its own tooltip, so it does not get a second one.
  const isGuess = (tx.functionCandidates ?? 0) > 1;
  return (
    <span className="block font-mono text-xs theme-text sm:min-w-[8rem]">
      {isGuess ? (
        <span className={`inline-flex ${fit}`}>{name}</span>
      ) : (
        <Tooltip label={label} className={fit}>
          {name}
        </Tooltip>
      )}
    </span>
  );
}

/** A bare name gets call parentheses; a full signature already has its own. */
export function methodLabel(functionName: string): string {
  return functionName.includes("(") ? functionName : `${functionName}()`;
}

/** The old "To" `<td>`: contract-creation label, or the IN/OUT badge + address. */
function ToCell({
  tx,
  ownerAddress,
  onNavigate,
}: {
  tx: AddressTransaction;
  ownerAddress: string;
  onNavigate: (target: AddressNavTarget) => void;
}) {
  const isContractCreation = !tx.to || tx.to === "0x";
  if (isContractCreation) {
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wider theme-accent-bg theme-accent">
        Contract Creation
      </span>
    );
  }

  // IN and OUT are claims about THIS address. A row where it is neither the
  // sender nor the recipient (a validator seen only in the trace, say) gets no
  // badge: printing OUT there told readers they had sent the transaction.
  const owner = ownerAddress.toLowerCase();
  const direction =
    tx.to.toLowerCase() === owner ? "in" : tx.from.toLowerCase() === owner ? "out" : null;
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      {direction && <DirectionBadge isIn={direction === "in"} />}
      <LinkButton target={{ type: "address", value: tx.to }} onNavigate={onNavigate}>
        <MiddleTruncate value={tx.to} copyable={false} phone="clip" className="font-mono text-xs theme-accent" />
      </LinkButton>
    </div>
  );
}

function LinkButton({
  target,
  onNavigate,
  children,
}: {
  target: AddressNavTarget;
  onNavigate: (target: AddressNavTarget) => void;
  children: React.ReactNode;
}) {
  return (
    <ExplorerLink
      target={target}
      onNavigate={onNavigate}
      // `min-w-0`: harmless everywhere this renders as a plain inline link,
      // but load-bearing in ToCell — there this anchor is a flex item of the
      // IN/OUT-badge row, and without it the anchor's automatic (content-based)
      // min-width keeps it from shrinking, so the MiddleTruncate address inside
      // never gets narrow enough to trigger its own ellipsis and instead runs
      // off the card edge with a hard clip.
      className="font-mono text-xs hover:underline cursor-pointer theme-accent min-w-0"
    >
      {children}
    </ExplorerLink>
  );
}

function DirectionBadge({ isIn }: { isIn: boolean }) {
  return (
    <span
      className="shrink-0 whitespace-nowrap text-[9px] font-bold px-1 py-0.5 rounded"
      style={{
        backgroundColor: isIn
          ? "var(--color-success-muted)"
          : "var(--color-warning-muted)",
        color: isIn ? "var(--color-success)" : "var(--color-warning)",
      }}
    >
      {isIn ? "IN" : "OUT"}
    </span>
  );
}
