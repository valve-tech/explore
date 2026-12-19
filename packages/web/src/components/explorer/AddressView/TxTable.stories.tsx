import type { Meta, StoryObj } from "@storybook/react-vite";
import type { AddressTransaction } from "../../../api/explorer";
import type { SignatureMatch } from "../../../api/signatures";
import { TransactionsTab } from "./TransactionsTab";
import {
  AWKWARD_TRANSACTIONS,
  INNER_REVERT_HASH,
  MANY_TRANSACTIONS,
  OWNER,
  addressTransaction,
} from "../../../storybook/fixtures";

/**
 * The address transaction table inside TransactionsTab, its only host, so the
 * relation filter and the page footer sit where they do in the app. The
 * loading and failed states belong to SectionFallback.
 */
const meta: Meta = { title: "Explorer/Address/TxTable" };
export default meta;

const ignore = () => {};

/** What the guessed-name tooltip lists when it opens. */
const GUESSES = [
  "ijekfhacdgb()",
  "wycpnbqcyf()",
  "fulfillBasicOrder_efficient_6GL6yc((address,uint256,uint256,address,address,address,uint256,uint256,uint8,uint256,uint256,bytes32,uint256,bytes32,bytes32,uint256,(uint256,address)[],bytes))",
].map((textSignature): SignatureMatch => ({ selector: "0x00000000", textSignature, sigType: "function" }));

function tab(txs: AddressTransaction[], total = txs.length) {
  return (
    <TransactionsTab
      ownerAddress={OWNER}
      txs={txs}
      page={1}
      total={total}
      pageSize={50}
      onLoadPage={ignore}
      onPageSize={ignore}
      onNavigate={ignore}
    />
  );
}

export const Empty: StoryObj = { render: () => tab([]) };

export const OneRow: StoryObj = { render: () => tab([addressTransaction(0)]) };

export const ManyRows: StoryObj = { render: () => tab(MANY_TRANSACTIONS, 194_077) };

/**
 * One row per awkward state: a long signature, huge and tiny values, a
 * failure, a contract creation, an inner revert, a guessed method name, a
 * trace-only row, unknown and complete relation sets, and a row with fields
 * missing.
 */
export const AwkwardRows: StoryObj = {
  render: () => tab(AWKWARD_TRANSACTIONS),
  parameters: {
    // The inner-revert check runs against the reader's own node. The story
    // places its answer in the cache instead.
    queryData: [[["byo-inner-revert", 369, INNER_REVERT_HASH], true]],
    api: { "/api/signatures": () => ({ ok: true, matches: GUESSES }) },
  },
};

/**
 * The compact phone rows, opened at 375px: the awkward rows above, then the
 * ordinary ones.
 */
export const PhoneCards: StoryObj = {
  render: () => tab([...AWKWARD_TRANSACTIONS, ...MANY_TRANSACTIONS.slice(12)]),
  parameters: AwkwardRows.parameters,
  globals: { viewport: { value: "phone", isRotated: false } },
};

/** The same rows on Ethereum, where the native symbol differs. */
export const AwkwardRowsOnEthereum: StoryObj = {
  render: () => tab(AWKWARD_TRANSACTIONS),
  parameters: { route: "/eip155/1/address/x" },
};

/** Rows from a cache older than the relations field: no filter bar, no icons. */
export const NoRelations: StoryObj = {
  render: () => tab(MANY_TRANSACTIONS.slice(0, 3).map((tx) => ({ ...tx, relations: undefined }))),
};
