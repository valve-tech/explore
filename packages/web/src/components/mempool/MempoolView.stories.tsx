import type { Meta, StoryObj } from "@storybook/react-vite";
import MempoolView from "./MempoolView";
import { failWith, pendingForever } from "../../storybook/offline";
import {
  MEMPOOL_AWKWARD,
  MEMPOOL_EMPTY,
  MEMPOOL_MANY,
  MEMPOOL_ONE,
  envelope,
} from "../../storybook/fixtures";

/** The mempool list: a table from 640px up, cards on a phone. */
const meta: Meta = { title: "Mempool/MempoolView", parameters: { route: "/eip155/369/mempool" } };
export default meta;

const PENDING = "/api/mempool/pending";

export const Loading: StoryObj = { parameters: { api: { [PENDING]: pendingForever } }, render: () => <MempoolView /> };

export const Empty: StoryObj = {
  parameters: { api: { [PENDING]: () => envelope(MEMPOOL_EMPTY) } },
  render: () => <MempoolView />,
};

export const Failed: StoryObj = {
  parameters: { api: { [PENDING]: failWith(503, "txpool_content is not available on this node: the method does not exist or is not enabled (-32601)") } },
  render: () => <MempoolView />,
};

export const OneRow: StoryObj = {
  parameters: { api: { [PENDING]: () => envelope(MEMPOOL_ONE) } },
  render: () => <MempoolView />,
};

/** Every type, a legacy price, no fee fields, a huge nonce, and huge and tiny fees and counts. */
export const AwkwardRows: StoryObj = {
  parameters: { api: { [PENDING]: () => envelope(MEMPOOL_AWKWARD) } },
  render: () => <MempoolView />,
};

export const ManyRows: StoryObj = {
  parameters: { api: { [PENDING]: () => envelope(MEMPOOL_MANY) } },
  render: () => <MempoolView />,
};
