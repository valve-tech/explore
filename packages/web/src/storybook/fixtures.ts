/**
 * Data for Storybook stories. Each shape matches the API type the component
 * reads, and the values are the awkward ones live data rarely shows.
 */
import type { AddressToken, AddressTransaction } from "../api/explorer";
import type { GasOracleState } from "../api/gas";
import type { MempoolPending, PendingTx } from "../api/mempool";

/** The address whose page the address stories render. */
export const OWNER = "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984";
export const COUNTERPARTY = "0xA1077a294dDE1B09bB078844df40758a5D0f9a27";
export const ROUTER = "0x165C3410fC91EF562C50559f7d2289fEbed552d9";

/** A distinct, well-formed transaction hash for each index. */
export function hashOf(index: number): string {
  return `0x${(index + 0xab12).toString(16).padStart(8, "0").repeat(8)}`;
}

const NOW_SECONDS = Math.floor(Date.now() / 1000);

export const LONG_SIGNATURE =
  "swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)";

/** One address-page row. A plain outgoing transfer unless overridden. */
export function addressTransaction(
  index: number,
  overrides: Partial<AddressTransaction> = {},
): AddressTransaction {
  return {
    relations: ["sender"],
    hash: hashOf(index),
    blockNumber: String(24_371_902 - index),
    timeStamp: String(NOW_SECONDS - 75 * (index + 1)),
    from: OWNER,
    to: COUNTERPARTY,
    value: "1500000000000000000",
    valuePLS: "1.5",
    gas: "21000",
    gasUsed: "21000",
    gasPrice: "2061000000000000",
    isError: "0",
    functionName: "",
    functionCandidates: 0,
    methodId: "0x",
    input: "0x",
    type: "eip1559",
    maxFeePerGas: "2061000000000000",
    maxPriorityFeePerGas: "2000000000000000",
    ...overrides,
  };
}

/** The hash of the row the inner-revert story marks. */
export const INNER_REVERT_HASH = hashOf(6);

/** One row for each state the table must survive. */
export const AWKWARD_TRANSACTIONS: AddressTransaction[] = [
  addressTransaction(0, {
    relations: ["recipient"],
    from: COUNTERPARTY,
    to: OWNER,
  }),
  addressTransaction(1, {
    relations: ["sender", "token", "event"],
    to: ROUTER,
    functionName: LONG_SIGNATURE,
    functionCandidates: 1,
    methodId: "0x5c11d795",
    valuePLS: "0",
    gasUsed: "1284551",
  }),
  addressTransaction(2, {
    valuePLS: "123456789012.123456789012345678",
    functionName: "deposit",
    functionCandidates: 1,
    methodId: "0xd0e30db0",
  }),
  addressTransaction(3, { valuePLS: "0.000000000000000001" }),
  addressTransaction(4, {
    isError: "1",
    to: ROUTER,
    functionName: "transfer(address,uint256)",
    functionCandidates: 1,
    methodId: "0xa9059cbb",
    valuePLS: "0",
  }),
  addressTransaction(5, {
    relations: ["sender", "creation"],
    to: "",
    functionName: "",
    valuePLS: "0",
    gasUsed: "4812337",
  }),
  addressTransaction(6, {
    to: ROUTER,
    functionName: "multicall(bytes[])",
    functionCandidates: 1,
    methodId: "0xac9650d8",
    valuePLS: "0",
  }),
  addressTransaction(7, {
    to: ROUTER,
    functionName: "ijekfhacdgb()",
    functionCandidates: 6,
    methodId: "0x00000000",
    valuePLS: "0",
  }),
  addressTransaction(8, {
    relations: ["trace"],
    from: COUNTERPARTY,
    to: ROUTER,
    functionName: "execute(bytes,bytes[],uint256)",
    functionCandidates: 1,
    methodId: "0x3593564c",
    valuePLS: "0",
  }),
  addressTransaction(9, { relations: [] }),
  addressTransaction(10, {
    relations: ["sender", "recipient", "creation", "calldata", "token", "event", "trace"],
    to: OWNER,
  }),
  // A row from a cache older than several fields, with a type the app does not name.
  addressTransaction(11, {
    relations: undefined,
    functionCandidates: undefined,
    timeStamp: "",
    gasUsed: "0",
    type: "0x7e",
    gasPrice: "",
    maxFeePerGas: null,
    maxPriorityFeePerGas: null,
  }),
];

/** Fifty ordinary rows, for a full page. */
export const MANY_TRANSACTIONS: AddressTransaction[] = Array.from({ length: 50 }, (_, index) =>
  addressTransaction(index, index % 3 === 0 ? { relations: ["recipient"], from: COUNTERPARTY, to: OWNER } : {}),
);

function token(overrides: Partial<AddressToken>): AddressToken {
  return {
    balance: "5456510000000000000000",
    formattedBalance: "5,456.51",
    contractAddress: COUNTERPARTY,
    name: "Wrapped Pulse",
    symbol: "WPLS",
    decimals: "18",
    type: "ERC-20",
    ...overrides,
  };
}

export const ONE_TOKEN: AddressToken[] = [token({})];

export const AWKWARD_TOKENS: AddressToken[] = [
  token({}),
  token({
    name: "A Token With A Name That Runs To Forty Chr",
    symbol: "LONGSYMBOLTHATNEVERENDS",
    contractAddress: ROUTER,
  }),
  token({
    name: "Visit claim-rewards.example to claim your 5000 USD airdrop before it expires today",
    symbol: "claim-rewards.example",
    formattedBalance: "750,000",
  }),
  token({
    name: "Huge",
    symbol: "HUGE",
    formattedBalance: "115,792,089,237,316,195,423,570,985,008,687,907,853,269.984665640564039457",
  }),
  token({ name: "Dust", symbol: "DUST", formattedBalance: "0.000000000000000001" }),
  token({ name: "", symbol: "", formattedBalance: "0" }),
  token({ name: "Pulse Punks", symbol: "PUNK", formattedBalance: "3", decimals: "0", type: "ERC-721" }),
];

function pendingTransaction(index: number, overrides: Partial<PendingTx> = {}): PendingTx {
  return {
    hash: hashOf(index + 100),
    from: index % 2 === 0 ? OWNER : COUNTERPARTY,
    nonce: 12 + index,
    type: "eip1559",
    gasPrice: null,
    maxFeePerGas: "10743333333333333",
    maxPriorityFeePerGas: "1743333333333333",
    ...overrides,
  };
}

export const MEMPOOL_ONE: MempoolPending = {
  transactions: [pendingTransaction(0)],
  pendingCount: 1,
  queuedCount: 0,
  truncated: false,
};

export const MEMPOOL_AWKWARD: MempoolPending = {
  transactions: [
    pendingTransaction(0),
    pendingTransaction(1, { type: "legacy", gasPrice: "2061000000000000", maxFeePerGas: null, maxPriorityFeePerGas: null }),
    pendingTransaction(2, { type: "eip4844", nonce: 4_294_967_295 }),
    pendingTransaction(3, { type: "eip7702", maxFeePerGas: "1", maxPriorityFeePerGas: "1" }),
    pendingTransaction(4, { type: "eip2930", gasPrice: null, maxFeePerGas: null, maxPriorityFeePerGas: null }),
    pendingTransaction(5, { type: "0x7e", maxFeePerGas: "987654321987654321987654321", maxPriorityFeePerGas: "987654321987654321987654321" }),
  ],
  pendingCount: 1_284_551,
  queuedCount: 98_765,
  truncated: true,
};

export const MEMPOOL_MANY: MempoolPending = {
  transactions: Array.from({ length: 60 }, (_, index) => pendingTransaction(index)),
  pendingCount: 60,
  queuedCount: 4,
  truncated: false,
};

export const MEMPOOL_EMPTY: MempoolPending = {
  transactions: [],
  pendingCount: 0,
  queuedCount: 0,
  truncated: false,
};

function tier(tipWei: string, capWei: string) {
  return { maxPriorityFeePerGas: tipWei, maxFeePerGas: capWei, gasPrice: capWei, maxFeePerBlobGas: null };
}

/** PulseChain-sized fees: hundreds of thousands of gwei. */
export const GAS_PULSECHAIN: GasOracleState = {
  chainId: 369,
  blockNumber: "24371902",
  baseFee: "482113905822143",
  baseFeeTrend: "rising",
  baseFeeHistory: Array.from({ length: 21 }, (_, index) => String(400_000_000_000_000 + index * 4_100_000_000_000)),
  mempool: { pendingCount: "1284", queuedCount: "12", pendingGasDemand: "91000000", blockGasLimit: "30000000" },
  tiers: {
    slow: tier("1000000000000", "483113905822143"),
    standard: tier("743333333333333", "1225447239155476"),
    fast: tier("1743333333333333", "10743333333333333"),
    instant: tier("5000000000000000", "25000000000000000"),
  },
};

/** A quiet chain: fees far below one gwei, a flat history, an empty mempool. */
export const GAS_TINY: GasOracleState = {
  chainId: 1,
  blockNumber: "21000000",
  baseFee: "7",
  baseFeeTrend: "stable",
  baseFeeHistory: Array.from({ length: 21 }, () => "7"),
  mempool: { pendingCount: "0", queuedCount: "0", pendingGasDemand: "0", blockGasLimit: "30000000" },
  tiers: {
    slow: tier("0", "7"),
    standard: tier("0", "7"),
    fast: tier("1", "8"),
    instant: tier("2", "9"),
  },
};

/** Fees and counts far above anything seen, and a one-point history. */
export const GAS_HUGE: GasOracleState = {
  chainId: 369,
  blockNumber: "24371902",
  baseFee: "987654321987654321987654",
  baseFeeTrend: "falling",
  baseFeeHistory: ["987654321987654321987654"],
  mempool: { pendingCount: "98765432", queuedCount: "0", pendingGasDemand: "0", blockGasLimit: "30000000" },
  tiers: {
    slow: tier("987654321987654321987654", "1987654321987654321987654"),
    standard: tier("987654321987654321987654", "1987654321987654321987654"),
    fast: tier("987654321987654321987654", "1987654321987654321987654"),
    instant: tier("987654321987654321987654", "1987654321987654321987654"),
  },
};

/** The API's success envelope. */
export function envelope<T>(result: T): { ok: true; result: T } {
  return { ok: true, result };
}
