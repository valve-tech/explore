/**
 * Bring-your-own-RPC inner-call revert check for the address transaction table.
 *
 * A successful transaction can still contain a reverted inner call. The
 * server does not trace per row (its debug endpoints are off in production),
 * so this runs `debug_traceTransaction` with the `callTracer` straight on the
 * user's own node. It runs only when the user has pointed the chain at that
 * node, and never on the shared demo key: per-row traces there would cost the
 * shared fleet.
 *
 * Results are cached per chain and hash by TanStack Query (see
 * `useInnerRevertMarks`). A node that refuses the method stops the rest of the
 * page through a gate; a refusal is never cached, so a node that later turns
 * debug on gets asked again.
 */

import { RpcHttpError, sendRpcRequest, type JsonRpcResponse } from "../api/rpc";
import { isRpcOverridden, resolveRpcUrl } from "./rpcEndpoint";

/** The public shared demo key marker in an RPC URL. */
const DEMO_KEY_MARKER = "vk_demo";
/** Rows traced at once across the app. Keeps a self-hosted node from a burst. */
const TRACE_CONCURRENCY = 4;
/** JSON-RPC "method not found". */
const METHOD_NOT_FOUND = -32601;

/** The part of a `callTracer` frame this check reads. */
export interface CallFrame {
  error?: string;
  calls?: CallFrame[];
}

/** Thrown when the node refuses debug, or when the page's gate is already closed. */
export class TraceRefusedError extends Error {
  constructor(message = "The node refuses debug_traceTransaction") {
    super(message);
    this.name = "TraceRefusedError";
  }
}

/** A JSON-RPC `error` reply from the node. */
class JsonRpcFailure extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.name = "JsonRpcFailure";
    this.code = code;
  }
}

/**
 * True when the endpoint may receive per-row traces: it must exist (the user
 * set one) and must not be the shared demo key.
 */
export function canTraceOnEndpoint(options: { endpoint: string | null }): boolean {
  return options.endpoint !== null && !options.endpoint.includes(DEMO_KEY_MARKER);
}

/** True when this chain's user-supplied node may receive per-row traces. */
export function canTraceChain(chainId: number): boolean {
  return canTraceOnEndpoint({
    endpoint: isRpcOverridden(chainId) ? resolveRpcUrl(chainId) : null,
  });
}

/**
 * True when a nested call (any call below the top frame) reverted. The top
 * frame's own error is ignored: the transaction result already covers it.
 */
export function hasInnerRevert(top: CallFrame | null | undefined): boolean {
  return (top?.calls ?? []).some(
    (child) => child.error !== undefined || hasInnerRevert(child),
  );
}

/**
 * Caps how many async tasks run at once. Tasks past the cap wait in order and
 * start as earlier ones finish.
 */
export function createConcurrencyLimit(maxConcurrent: number) {
  let active = 0;
  const waiting: Array<() => void> = [];
  return function limit<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const start = () => {
        active += 1;
        task()
          .then(resolve, reject)
          .finally(() => {
            active -= 1;
            waiting.shift()?.();
          });
      };
      if (active < maxConcurrent) start();
      else waiting.push(start);
    });
  };
}

const traceLimit = createConcurrencyLimit(TRACE_CONCURRENCY);

/**
 * One page's refusal flag. Once a refusal closes it, the page's pending rows
 * fail fast without a request.
 */
export interface TraceGate {
  isRefused(): boolean;
  refuse(): void;
}

/** A new open gate for one page of rows. */
export function createTraceGate(): TraceGate {
  let refused = false;
  return {
    isRefused: () => refused,
    refuse: () => {
      refused = true;
    },
  };
}

/** A 401 or 403 from the node, or JSON-RPC "method not found", means no debug. */
function isRefusal(error: unknown): boolean {
  if (error instanceof RpcHttpError) return error.status === 401 || error.status === 403;
  if (error instanceof JsonRpcFailure) return error.code === METHOD_NOT_FOUND;
  return false;
}

async function traceOnce(options: { chainId: number; hash: string; gate: TraceGate }): Promise<boolean> {
  if (options.gate.isRefused()) throw new TraceRefusedError();
  try {
    const response = (await sendRpcRequest(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "debug_traceTransaction",
        params: [options.hash, { tracer: "callTracer" }],
      },
      options.chainId,
    )) as JsonRpcResponse;
    if (response.error) throw new JsonRpcFailure(response.error.code, response.error.message);
    if (typeof response.result !== "object" || response.result === null) {
      throw new Error("The node returned no trace");
    }
    return hasInnerRevert(response.result as CallFrame);
  } catch (error) {
    if (isRefusal(error)) options.gate.refuse();
    throw error;
  }
}

/**
 * Whether a successful transaction has an inner reverted call, read from the
 * user's node. Throws on any failure; the caller shows nothing for that row.
 * The concurrency cap is shared across the app.
 */
export function fetchInnerRevert(options: { chainId: number; hash: string; gate: TraceGate }): Promise<boolean> {
  return traceLimit(() => traceOnce(options));
}
