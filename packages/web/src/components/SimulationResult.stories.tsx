import type { Meta, StoryObj } from "@storybook/react-vite";
import SimulationResultPanel from "./SimulationResult";
import type { SimulationResult } from "../types";
import { COUNTERPARTY, OWNER, ROUTER, hashOf } from "../storybook/fixtures";

const meta: Meta = { title: "Simulation/SimulationResult" };
export default meta;

const WORD = hashOf(9).slice(2);

const SUCCESS: SimulationResult = {
  success: true,
  gasEstimate: "51234",
  returnData: `0x${"0".repeat(63)}1`,
  decodedCall: {
    functionName: "transfer",
    params: [
      { name: "to", type: "address", value: COUNTERPARTY },
      { name: "amount", type: "uint256", value: "1500000000000000000" },
    ],
  },
  decodedReturn: { values: [{ name: "", type: "bool", value: "true" }] },
  logs: [
    {
      address: ROUTER,
      topics: [hashOf(1), hashOf(2), hashOf(3)],
      data: `0x${WORD}`,
      decoded: {
        eventName: "Transfer",
        params: [
          { name: "from", type: "address", value: OWNER },
          { name: "to", type: "address", value: COUNTERPARTY },
          { name: "value", type: "uint256", value: "1500000000000000000" },
        ],
      },
    },
  ],
};

/** Long names, a tuple array, kilobytes of return data, and an undecoded log. */
const AWKWARD: SimulationResult = {
  success: true,
  gasEstimate: "115792089237316195423570985008687907853269984665640564039457584007913129639935",
  returnData: `0x${WORD.repeat(8)}`,
  decodedCall: {
    functionName: "swapExactTokensForTokensSupportingFeeOnTransferTokens",
    params: [
      { name: "amountIn", type: "uint256", value: "115792089237316195423570985008687907853269984665640564039457584007913129639935" },
      { name: "", type: "address[]", value: `[${OWNER},${COUNTERPARTY},${ROUTER}]` },
      {
        name: "aParameterNameThatIsMuchLongerThanAnyoneShouldWrite",
        type: "tuple(address,uint256,uint256,address,address,address,uint256,uint256,uint8)[]",
        value: `[(${OWNER},1,2,${COUNTERPARTY},${ROUTER},${OWNER},3,4,5)]`,
      },
    ],
  },
  decodedReturn: {
    values: [{ name: "amounts", type: "uint256[]", value: "[1500000000000000000,1,115792089237316195423570985008687907853269984665640564039457584007913129639935]" }],
  },
  logs: [
    { address: ROUTER, topics: [hashOf(1), hashOf(2), hashOf(3), hashOf(4)], data: `0x${WORD.repeat(12)}` },
    { address: ROUTER, topics: [], data: "0x" },
  ],
};

const panel = (result: SimulationResult | null, state: { loading?: boolean; error?: string } = {}) => (
  <SimulationResultPanel result={result} loading={state.loading ?? false} error={state.error ?? null} />
);

export const Empty: StoryObj = { render: () => panel(null) };

export const Loading: StoryObj = { render: () => panel(null, { loading: true }) };

export const Failed: StoryObj = {
  render: () => panel(null, { error: "Simulation failed: HTTP 502" }),
};

export const FailedWithLongMessage: StoryObj = {
  render: () =>
    panel(null, {
      error: `execution reverted: custom error 0x08c379a0${WORD.repeat(6)} at ${ROUTER} while calling ${COUNTERPARTY}`,
    }),
};

export const Success: StoryObj = { render: () => panel(SUCCESS) };

export const Reverted: StoryObj = {
  render: () =>
    panel({
      success: false,
      gasEstimate: null,
      returnData: "0x",
      revertReason: "UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT",
      decodedCall: SUCCESS.decodedCall,
    }),
};

/** A revert reason that is raw bytes with no break point. */
export const RevertedWithRawReason: StoryObj = {
  render: () =>
    panel({ success: false, gasEstimate: "21000", returnData: null, revertReason: `0x08c379a0${WORD.repeat(8)}` }),
};

export const AwkwardValues: StoryObj = { render: () => panel(AWKWARD) };

/** A success with no return data, no decoded call, and no logs. */
export const MissingFields: StoryObj = {
  render: () => panel({ success: true, gasEstimate: null, returnData: null }),
};
