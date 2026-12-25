import { EventEmitter } from "node:events";
import Redis from "ioredis";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getRedisClient, resolveAdminRedisUrl } from "@/lib/redis";
import type { ServiceDomain } from "@/lib/ecosystem/identity-contracts";

export type OutboxDeliveryStatus = "PENDING" | "PUBLISHED" | "FAILED" | "DEAD_LETTER";

export interface OutboxEventRecord {
  streamSeq: number;
  eventId: string;
  domain: ServiceDomain | string;
  eventType: string;
  channel: string;
  recipientUserId: string | null;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  status: OutboxDeliveryStatus | string;
  attempts: number;
  createdAt: string;
}

export interface EnqueueOutboxInput {
  domain: ServiceDomain;
  eventType: string;
  channel: string;
  recipientUserId?: string | null;
  idempotencyKey: string;
  payload: Record<string, unknown>;
}

const REDIS_CHANNEL_PREFIX = "celeventic:rt:v1:";
export const MAX_CONCURRENT_SSE_PER_USER = 5;
export const MAX_OUTBOX_DELIVERY_ATTEMPTS = 5;

const globalBus = globalThis as unknown as {
  __celeventicLocalRealtimeBus?: EventEmitter;
  __celeventicActiveSseCounts?: Map<string, number>;
};

const localBus = (globalBus.__celeventicLocalRealtimeBus ??= (() => {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(500);
  return emitter;
})());

const activeSseCounts = (globalBus.__celeventicActiveSseCounts ??= new Map<string, number>());

export function userChannel(userId: string): string {
  return `user:${userId}`;
}

export function isAuthorizedUserChannel(channel: string, userId: string): boolean {
  return channel === userChannel(userId);
}

export function acquireUserStreamSlot(userId: string): {
  allowed: boolean;
  activeCount: number;
} {
  const current = activeSseCounts.get(userId) ?? 0;
  if (current >= MAX_CONCURRENT_SSE_PER_USER) {
    return { allowed: false, activeCount: current };
  }
  const next = current + 1;
  activeSseCounts.set(userId, next);
  return { allowed: true, activeCount: next };
}

export function releaseUserStreamSlot(userId: string): number {
  const current = activeSseCounts.get(userId) ?? 0;
  const next = Math.max(0, current - 1);
  if (next === 0) {
    activeSseCounts.delete(userId);
  } else {
    activeSseCounts.set(userId, next);
  }
  return next;
}

export function getActiveUserStreamCount(userId: string): number {
  return activeSseCounts.get(userId) ?? 0;
}

function toOutboxRecord(row: {
  streamSeq: number;
  eventId: string;
  domain: string;
  eventType: string;
  channel: string;
  recipientUserId: string | null;
  idempotencyKey: string;
  payloadJson: string;
  status: string;
  attempts: number;
  createdAt: Date;
}): OutboxEventRecord {
  let payload: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(row.payloadJson) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      payload = parsed as Record<string, unknown>;
    }
  } catch {
    payload = {};
  }
  return {
    streamSeq: row.streamSeq,
    eventId: row.eventId,
    domain: row.domain,
    eventType: row.eventType,
    channel: row.channel,
    recipientUserId: row.recipientUserId,
    idempotencyKey: row.idempotencyKey,
    payload,
    status: row.status,
    attempts: row.attempts,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Durable transactional outbox writer with strict idempotency suppression.
 * Accepts an optional Prisma transaction client so domain writes and outbox
 * persistence commit atomically. Redis Pub/Sub fan-out happens after commit
 * (or best-effort when using the root client) and is NEVER treated as durable storage.
 */
export async function enqueueOutboxEvent(
  input: EnqueueOutboxInput,
  options?: {
    tx?: Prisma.TransactionClient;
    db?: PrismaClient;
    publishImmediately?: boolean;
  }
): Promise<{ event: OutboxEventRecord; deduplicated: boolean }> {
  const client = options?.tx ?? options?.db ?? prisma;
  const payloadJson = JSON.stringify(input.payload);

  const existing = await client.ecosystemOutboxEvent.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    return { event: toOutboxRecord(existing), deduplicated: true };
  }

  let created;
  try {
    created = await client.ecosystemOutboxEvent.create({
      data: {
        domain: input.domain,
        eventType: input.eventType,
        channel: input.channel,
        recipientUserId: input.recipientUserId ?? null,
        idempotencyKey: input.idempotencyKey,
        payloadJson,
        status: "PENDING",
      },
    });
  } catch (err: unknown) {
    // Handle concurrent duplicate race via P2002 unique constraint on idempotencyKey
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code?: string }).code === "P2002"
    ) {
      const winner = await client.ecosystemOutboxEvent.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (winner) {
        return { event: toOutboxRecord(winner), deduplicated: true };
      }
    }
    throw err;
  }

  const record = toOutboxRecord(created);

  // Only publish live immediately when not inside an uncommitted transaction
  if (!options?.tx && options?.publishImmediately !== false) {
    await publishOutboxEventToTransport(record, options?.db ?? prisma);
  }

  return { event: record, deduplicated: false };
}

/**
 * Publishes an already-persisted outbox event to Redis Pub/Sub (multi-instance fan-out)
 * and the local process EventEmitter fallback, then marks the outbox row PUBLISHED.
 */
export async function publishOutboxEventToTransport(
  event: OutboxEventRecord,
  db: PrismaClient = prisma
): Promise<{ publishedVia: "redis" | "local"; ok: boolean }> {
  const serialized = JSON.stringify(event);
  let publishedVia: "redis" | "local" = "local";

  const redis = await getRedisClient();
  if (redis) {
    try {
      if (redis.status === "wait") await redis.connect();
      await redis.publish(`${REDIS_CHANNEL_PREFIX}${event.channel}`, serialized);
      publishedVia = "redis";
    } catch {
      // Redis unavailable — fall back to local process bus; durable row still allows cursor replay
      localBus.emit(event.channel, event);
    }
  } else {
    localBus.emit(event.channel, event);
  }

  try {
    await db.ecosystemOutboxEvent.update({
      where: { streamSeq: event.streamSeq },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
        attempts: { increment: 1 },
        lastError: null,
      },
    });
  } catch {
    // Non-fatal: row remains replayable by streamSeq
  }

  return { publishedVia, ok: true };
}

/**
 * Records a delivery failure and moves the event to DEAD_LETTER after
 * MAX_OUTBOX_DELIVERY_ATTEMPTS with exponential backoff before retry.
 */
export async function markOutboxDeliveryFailure(
  streamSeq: number,
  errorMessage: string,
  db: PrismaClient = prisma
): Promise<{ status: OutboxDeliveryStatus; attempts: number; nextRetryAt: Date | null }> {
  const current = await db.ecosystemOutboxEvent.findUnique({ where: { streamSeq } });
  if (!current) {
    throw new Error(`Outbox event ${streamSeq} not found`);
  }
  const attempts = current.attempts + 1;
  const deadLetter = attempts >= MAX_OUTBOX_DELIVERY_ATTEMPTS;
  const status: OutboxDeliveryStatus = deadLetter ? "DEAD_LETTER" : "FAILED";
  const backoffSeconds = Math.min(300, Math.pow(2, attempts) * 5);
  const nextRetryAt = deadLetter ? null : new Date(Date.now() + backoffSeconds * 1000);

  await db.ecosystemOutboxEvent.update({
    where: { streamSeq },
    data: {
      status,
      attempts,
      nextRetryAt,
      lastError: errorMessage.slice(0, 500),
    },
  });

  return { status, attempts, nextRetryAt };
}

/**
 * Durable reconnect replay query backed strictly by monotonic streamSeq cursor.
 * Always bounded (max 100 events per replay batch).
 */
export async function readOutboxEventsAfterCursor(
  params: {
    channel: string;
    afterStreamSeq: number;
    limit?: number;
  },
  db: PrismaClient = prisma
): Promise<{ events: OutboxEventRecord[]; hasMore: boolean; lastStreamSeq: number }> {
  const safeAfter = Number.isFinite(params.afterStreamSeq) && params.afterStreamSeq >= 0
    ? Math.floor(params.afterStreamSeq)
    : 0;
  const safeLimit = Math.max(1, Math.min(100, Math.floor(params.limit ?? 50)));

  const rows = await db.ecosystemOutboxEvent.findMany({
    where: {
      channel: params.channel,
      streamSeq: { gt: safeAfter },
      status: { not: "DEAD_LETTER" },
    },
    orderBy: { streamSeq: "asc" },
    take: safeLimit + 1,
  });

  const hasMore = rows.length > safeLimit;
  const slice = hasMore ? rows.slice(0, safeLimit) : rows;
  const events = slice.map(toOutboxRecord);
  const lastStreamSeq = events.length > 0 ? events[events.length - 1].streamSeq : safeAfter;

  return { events, hasMore, lastStreamSeq };
}

/**
 * Propagates a session revocation event to all active SSE streams for a user.
 */
export async function publishSessionRevocation(
  userId: string,
  reason: string,
  db: PrismaClient = prisma
): Promise<OutboxEventRecord> {
  const { event } = await enqueueOutboxEvent(
    {
      domain: "identity",
      eventType: "session.revoked",
      channel: userChannel(userId),
      recipientUserId: userId,
      idempotencyKey: `session.revoked:${userId}:${Date.now()}`,
      payload: { reason, revokedAt: new Date().toISOString() },
    },
    { db }
  );
  return event;
}

/**
 * Subscribes a live SSE stream to a user's authorized channel via Redis Pub/Sub
 * (using a dedicated subscriber connection when REDIS_URL is configured) or the
 * local EventEmitter bus in single-node development.
 */
export async function subscribeToRealtimeChannel(
  channel: string,
  onEvent: (event: OutboxEventRecord) => void
): Promise<{
  transport: "redis" | "local";
  unsubscribe: () => Promise<void>;
}> {
  const resolvedRedisUrl = await resolveAdminRedisUrl();
  if (resolvedRedisUrl) {
    try {
      const sub = new Redis(resolvedRedisUrl, {
        maxRetriesPerRequest: 2,
        enableOfflineQueue: false,
      });
      const redisChannel = `${REDIS_CHANNEL_PREFIX}${channel}`;
      sub.on("message", (_ch: string, raw: string) => {
        try {
          const parsed = JSON.parse(raw) as OutboxEventRecord;
          if (parsed && typeof parsed.streamSeq === "number") {
            onEvent(parsed);
          }
        } catch {
          // Ignore malformed transport message
        }
      });
      sub.on("error", () => {
        // Keep process resilient if Redis flickers; client reconnects via durable cursor
      });
      await sub.subscribe(redisChannel);
      return {
        transport: "redis",
        unsubscribe: async () => {
          try {
            await sub.unsubscribe(redisChannel);
          } catch {
            // ignore
          }
          try {
            sub.disconnect();
          } catch {
            // ignore
          }
        },
      };
    } catch {
      // Fall through to local bus if Redis connection cannot be established
    }
  }

  const handler = (event: OutboxEventRecord) => onEvent(event);
  localBus.on(channel, handler);
  return {
    transport: "local",
    unsubscribe: async () => {
      localBus.off(channel, handler);
    },
  };
}

export function formatSseEventFrame(event: OutboxEventRecord): string {
  return [
    `id: ${event.streamSeq}`,
    `event: ${event.eventType}`,
    `data: ${JSON.stringify(event)}`,
    "",
    "",
  ].join("\n");
}
