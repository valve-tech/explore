import { Icon } from "@iconify/react";
import { Link } from "react-router-dom";
import { isClosedFeature, visitorError } from "../../../lib/visitorError";

/** The heading for an error card, from the kind of failure. */
function panelTitle({
  closed,
  busy,
  needsSetup,
}: {
  closed: boolean;
  busy: boolean;
  needsSetup: boolean;
}): string {
  if (closed) return "Debugger Not Available";
  if (busy) return "Trace Busy";
  if (needsSetup) return "Debug API Not Available";
  return "Trace Error";
}

/** Error card. Shows the failure reason and — when the backend reported
 *  `debugAvailable === false` — embeds 3-line setup instructions for
 *  enabling `debug_*` RPC methods, for whoever runs the server. A visitor to
 *  a site that keeps the debugger closed gets a plain message instead. */
export function ErrorPanel({
  error,
  debugAvailable,
  busy = false,
  transactionPath = null,
}: {
  error: string;
  debugAvailable: boolean | null;
  /** The trace budget is spent. The request is fine; try again shortly. */
  busy?: boolean;
  /** The transaction's own page, which shows its calls without the debugger. */
  transactionPath?: string | null;
}) {
  const closed = isClosedFeature(error);
  const needsSetup = debugAvailable === false && !closed && !busy;

  return (
    <div className="rounded-lg p-4 theme-danger-bg">
      <div className="flex items-start gap-row">
        <Icon
          icon="heroicons:exclamation-circle"
          className="w-5 h-5 mt-0.5 flex-shrink-0 theme-danger"
        />
        <div>
          <h3 className="text-sm font-semibold mb-1 theme-danger">
            {panelTitle({ closed, busy, needsSetup })}
          </h3>
          <p className="text-sm theme-text">{visitorError(error, "Full traces are")}</p>
          {closed && transactionPath && (
            <Link to={transactionPath} className="text-sm theme-accent hover:underline">
              See this transaction's calls and revert reason
            </Link>
          )}
          {needsSetup && (
            <div className="mt-3 p-3 rounded text-xs space-y-1 theme-primary-bg theme-text-secondary">
              <p className="font-semibold theme-text">
                How to enable debug tracing:
              </p>
              <p>
                1. Run a node for this chain with <code className="theme-mono">--http.api=eth,debug,net</code>
              </p>
              <p>
                2. Set the <code className="theme-mono">DEBUG_RPC_URL</code> environment variable to your node's URL
              </p>
              <p>
                3. Restart the API server
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
