import type { Meta, StoryObj } from "@storybook/react-vite";
import { DataTable, type Column } from "./DataTable";
import { MiddleTruncate } from "./MiddleTruncate";
import { hashOf, LONG_SIGNATURE } from "../../storybook/fixtures";

const meta: Meta = { title: "Primitives/DataTable" };
export default meta;

interface Row {
  hash: string;
  method: string;
  amount: string;
}

const COLUMNS: Column<Row>[] = [
  {
    key: "hash",
    header: "Hash",
    primary: true,
    cell: (row) => (
      <span className="font-mono text-xs theme-accent">
        <MiddleTruncate value={row.hash} />
      </span>
    ),
  },
  { key: "method", header: "Method", cell: (row) => <span className="font-mono text-xs theme-text">{row.method}</span> },
  { key: "amount", header: "Amount", align: "right", cell: (row) => <span className="num text-xs theme-text">{row.amount}</span> },
  {
    key: "action",
    header: "",
    hideLabelOnCard: true,
    cell: () => <button type="button" className="text-xs px-2 py-1 theme-secondary-bg theme-text">Open</button>,
  },
];

const row = (index: number, overrides: Partial<Row> = {}): Row => ({
  hash: hashOf(index),
  method: "transfer(address,uint256)",
  amount: "1.5",
  ...overrides,
});

const table = (rows: Row[], columns = COLUMNS) => (
  <div className="card overflow-hidden">
    <DataTable columns={columns} rows={rows} rowKey={(item) => item.hash} />
  </div>
);

export const Empty: StoryObj = { render: () => table([]) };

export const NoColumns: StoryObj = { render: () => table([row(0)], []) };

export const OneRow: StoryObj = { render: () => table([row(0)]) };

export const ManyRows: StoryObj = {
  render: () => table(Array.from({ length: 40 }, (_, index) => row(index))),
};

export const LongValues: StoryObj = {
  render: () =>
    table([
      row(0),
      row(1, { method: LONG_SIGNATURE, amount: "123,456,789,012.123456789012345678" }),
      row(2, { method: "", amount: "" }),
    ]),
};
