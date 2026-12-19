import type { Meta, StoryObj } from "@storybook/react-vite";
import AlertToast from "./AlertToast";
import { hashOf } from "../storybook/fixtures";

/** The toast leaves after five seconds. Reload the story to see it again. */
const meta: Meta = { title: "Monitoring/AlertToast" };
export default meta;

export const Short: StoryObj = {
  render: () => <AlertToast alert={{ name: "Large transfer", type: "balance_change" }} match={{ summary: "12,500 PLS left the treasury" }} />,
};

export const NoSummary: StoryObj = {
  render: () => <AlertToast alert={{ name: "Large transfer", type: "balance_change" }} match={{}} />,
};

/** A long name, a long type, and a summary with an unbroken hash. */
export const LongValues: StoryObj = {
  render: () => (
    <AlertToast
      alert={{
        name: "Treasury multisig outgoing transfer above the daily limit on PulseChain",
        type: "function_call_with_decoded_arguments",
      }}
      match={{ summary: `Transaction ${hashOf(1)} called swapExactTokensForTokensSupportingFeeOnTransferTokens and moved 123,456,789,012.123456 PLS` }}
    />
  ),
};
