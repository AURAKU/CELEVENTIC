"use client";

import { useEffect, useRef, useState } from "react";

export interface CeleMeRealtimeEvent {
  eventType: string;
  payload: Record<string, unknown>;
  streamSeq: number;
}

/**
 * Subscribe to authenticated CeleMe user channel via durable SSE outbox.
 * Reconnects automatically when the connection drops.
 */
export function useCeleMeRealtime(enabled: boolean, onEvent: (evt: CeleMeRealtimeEvent) => void) {
  const [status, setStatus] = useState<"off" | "connecting" | "live" | "error">("off");
  const cursorRef = useRef(0);
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    if (!enabled) {
      setStatus("off");
      return;
    }

    let closed = false;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closed) return;
      setStatus("connecting");
      const url = `/api/v2/realtime/stream?cursor=${cursorRef.current}`;
      source = new EventSource(url);

      source.addEventListener("ready", () => setStatus("live"));
      source.onmessage = (msg) => {
        try {
          const data = JSON.parse(msg.data) as {
            streamSeq?: number;
            eventType?: string;
            payloadJson?: string;
            payload?: Record<string, unknown>;
          };
          if (typeof data.streamSeq === "number" && data.streamSeq > cursorRef.current) {
            cursorRef.current = data.streamSeq;
          }
          const payload =
            data.payload ??
            (data.payloadJson ? (JSON.parse(data.payloadJson) as Record<string, unknown>) : {});
          if (data.eventType?.startsWith("celeme.")) {
            handlerRef.current({
              eventType: data.eventType,
              payload,
              streamSeq: data.streamSeq ?? cursorRef.current,
            });
          }
        } catch {
          // ignore malformed frames
        }
      };
      source.onerror = () => {
        setStatus("error");
        source?.close();
        if (!closed) {
          retryTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      source?.close();
    };
  }, [enabled]);

  return status;
}
