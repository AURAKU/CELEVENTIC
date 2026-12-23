import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  acquireUserStreamSlot,
  formatSseEventFrame,
  isAuthorizedUserChannel,
  MAX_CONCURRENT_SSE_PER_USER,
  readOutboxEventsAfterCursor,
  releaseUserStreamSlot,
  subscribeToRealtimeChannel,
  userChannel,
  type OutboxEventRecord,
} from "@/services/ecosystem/realtime-bus.service";
import { shouldDeliverCeleMeCustomerRealtimeEvent } from "@/lib/celeme/call-capability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEARTBEAT_INTERVAL_MS = 20_000;

function parseCursor(req: NextRequest): number {
  const raw =
    req.headers.get("last-event-id") ??
    req.nextUrl.searchParams.get("cursor") ??
    "0";
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const requestedChannel = req.nextUrl.searchParams.get("channel") ?? userChannel(userId);
  if (!isAuthorizedUserChannel(requestedChannel, userId)) {
    return NextResponse.json(
      { error: "Forbidden: cannot subscribe to unauthorized channel" },
      { status: 403 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Account restricted or inactive" }, { status: 403 });
  }

  const slot = acquireUserStreamSlot(userId);
  if (!slot.allowed) {
    return NextResponse.json(
      {
        error: `Too many active realtime streams (limit ${MAX_CONCURRENT_SSE_PER_USER})`,
      },
      { status: 429, headers: { "Retry-After": "15" } }
    );
  }

  const initialCursor = parseCursor(req);
  const encoder = new TextEncoder();
  let closed = false;
  let lastSentSeq = initialCursor;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let unsubscribeFn: (() => Promise<void>) | null = null;

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (unsubscribeFn) {
      const fn = unsubscribeFn;
      unsubscribeFn = null;
      await fn();
    }
    releaseUserStreamSlot(userId);
  };

  // Raw ReadableStream<Uint8Array> avoids Node/undici TransformStream race issues
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const safeEnqueue = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          void cleanup();
        }
      };

      const sendEvent = (event: OutboxEventRecord) => {
        if (closed) return;
        // Duplicate suppression & monotonic ordering guard
        if (event.streamSeq <= lastSentSeq) return;
        lastSentSeq = event.streamSeq;
        if (!shouldDeliverCeleMeCustomerRealtimeEvent(event.eventType)) return;
        safeEnqueue(formatSseEventFrame(event));
        if (event.eventType === "session.revoked") {
          void cleanup().finally(() => {
            try {
              controller.close();
            } catch {
              // already closed
            }
          });
        }
      };

      try {
        // Subscribe BEFORE replay so events emitted during replay are buffered/deduplicated by streamSeq
        const subscription = await subscribeToRealtimeChannel(requestedChannel, sendEvent);
        unsubscribeFn = subscription.unsubscribe;

        safeEnqueue(
          `event: ready\ndata: ${JSON.stringify({
            channel: requestedChannel,
            transport: subscription.transport,
            cursor: initialCursor,
            heartbeatMs: HEARTBEAT_INTERVAL_MS,
          })}\n\n`
        );

        // Durable reconnect recovery from transactional outbox
        try {
          const replay = await readOutboxEventsAfterCursor({
            channel: requestedChannel,
            afterStreamSeq: initialCursor,
            limit: 100,
          });
          for (const ev of replay.events) {
            sendEvent(ev);
          }
          if (replay.hasMore) {
            safeEnqueue(
              `event: replay_truncated\ndata: ${JSON.stringify({
                lastStreamSeq: replay.lastStreamSeq,
                action: "reconnect_with_cursor",
              })}\n\n`
            );
          }
        } catch {
          // Outbox table not yet migrated in this local dev process; live stream still operates
        }

        heartbeatTimer = setInterval(() => {
          safeEnqueue(`: heartbeat ${Date.now()}\n\n`);
        }, HEARTBEAT_INTERVAL_MS);

        req.signal.addEventListener("abort", () => {
          void cleanup().finally(() => {
            try {
              controller.close();
            } catch {
              // ignore
            }
          });
        });
      } catch {
        await cleanup();
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
    cancel() {
      void cleanup();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
