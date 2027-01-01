import { useState, useEffect, useRef, useCallback } from "react";
import { wsUrl } from "../lib/apiBase";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AlertEventAlert {
  id: number;
  name: string;
  type: string;
  /** Chain the alert fired on. Optional: older servers omit it. */
  chainId?: number;
}

export interface AlertEventMatch {
  summary?: string;
  [key: string]: unknown;
}

export interface AlertEvent {
  type: "alert_triggered";
  data: {
    alert: AlertEventAlert;
    match: AlertEventMatch;
  };
  ts: number;
}

export interface UseAlertWebSocketResult {
  lastAlert: AlertEvent | null;
  connected: boolean;
  alerts: AlertEvent[];
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_ALERTS = 50;
const RECONNECT_DELAY_MS = 5_000;
/**
 * Stop after this many attempts in a row that never opened. A server that
 * refuses the upgrade (the public site closes /ws/alerts with 403) would
 * otherwise get one request from every open tab every 5 seconds, forever.
 */
export const MAX_FAILED_ATTEMPTS = 3;

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

/**
 * Connects to the WebSocket alert stream and returns the live alert feed.
 * Reconnects after a disconnect with a 5-second delay, and gives up after
 * {@link MAX_FAILED_ATTEMPTS} attempts in a row that never opened.
 */
export function useAlertWebSocket(): UseAlertWebSocketResult {
  const [connected, setConnected] = useState(false);
  const [lastAlert, setLastAlert] = useState<AlertEvent | null>(null);
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);
  const failedAttemptsRef = useRef(0);

  const connect = useCallback(() => {
    if (unmountedRef.current) return;

    const ws = new WebSocket(wsUrl("/ws/alerts"));
    wsRef.current = ws;
    let opened = false;

    ws.addEventListener("open", () => {
      if (unmountedRef.current) return;
      opened = true;
      failedAttemptsRef.current = 0;
      setConnected(true);
    });

    ws.addEventListener("close", () => {
      if (unmountedRef.current) return;
      setConnected(false);
      if (!opened) failedAttemptsRef.current += 1;
      if (failedAttemptsRef.current >= MAX_FAILED_ATTEMPTS) return;
      reconnectTimerRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
    });

    ws.addEventListener("error", () => {
      // close event fires after error, so reconnect is handled there
      if (unmountedRef.current) return;
      setConnected(false);
    });

    ws.addEventListener("message", (event: MessageEvent) => {
      if (unmountedRef.current) return;

      let parsed: unknown;
      try {
        parsed = JSON.parse(event.data as string);
      } catch {
        return;
      }

      if (
        typeof parsed !== "object" ||
        parsed === null ||
        (parsed as Record<string, unknown>)["type"] !== "alert_triggered"
      ) {
        return;
      }

      const alertEvent = parsed as AlertEvent;
      setLastAlert(alertEvent);
      setAlerts((prev) => [alertEvent, ...prev].slice(0, MAX_ALERTS));
    });
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    connect();

    return () => {
      unmountedRef.current = true;

      if (reconnectTimerRef.current !== null) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (wsRef.current !== null) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  return { lastAlert, connected, alerts };
}
