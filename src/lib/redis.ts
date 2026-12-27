import Redis from "ioredis";
import { redisUrlFromCredentials } from "@/lib/integrations/redis-runtime";

const globalForRedis = globalThis as unknown as {
  redis: Redis | null;
  redisRuntime?: {
    client: Redis | null;
    url: string | null;
    resolvedAt: number;
  };
};

/** Admin Redis URL cache. Production login limiter re-resolves at this interval. */
export const REDIS_RESOLVE_TTL_MS = 5_000;
const RESOLVE_TTL_MS = REDIS_RESOLVE_TTL_MS;

function attachErrorHandler(client: Redis) {
  client.on("error", () => {
    // Redis is optional locally. Avoid crashing the Node process on connection failures.
  });
}

function createRedisClient(url: string): Redis | null {
  try {
    const client = new Redis(url, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    attachErrorHandler(client);
    return client;
  } catch {
    return null;
  }
}

function createEnvRedisClient(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  return createRedisClient(url);
}

/**
 * Compatibility export for tests and older call sites that imported the
 * import-time env client. Runtime paths must use getRedisClient() so Admin
 * REDIS enable/disable and stored URLs stay authoritative.
 */
export const redis = globalForRedis.redis ?? createEnvRedisClient();
if (process.env.NODE_ENV !== "production" && redis) {
  globalForRedis.redis = redis;
}

function runtimeState() {
  if (!globalForRedis.redisRuntime) {
    globalForRedis.redisRuntime = { client: null, url: null, resolvedAt: 0 };
  }
  return globalForRedis.redisRuntime;
}

function disconnectClient(client: Redis | null | undefined) {
  if (!client) return;
  try {
    client.disconnect();
  } catch {
    // ignore
  }
}

export function invalidateRedisRuntimeCache(): void {
  const state = runtimeState();
  if (state.client && state.client !== redis) {
    disconnectClient(state.client);
  }
  state.client = null;
  state.url = null;
  state.resolvedAt = 0;
}

export async function resolveAdminRedisUrl(): Promise<string | null> {
  try {
    const { getProviderCredentials } = await import("@/lib/integrations/integration-runtime");
    const creds = await getProviderCredentials("REDIS");
    return redisUrlFromCredentials(creds);
  } catch {
    // Disable cannot be confirmed if the catalog/database is unavailable.
    return null;
  }
}

/**
 * Lazy Redis client that honors Admin → Integrations.
 * Disable is authoritative. Stored URL wins. Env fills gaps only while enabled.
 */
export async function getRedisClient(): Promise<Redis | null> {
  const state = runtimeState();
  const now = Date.now();
  if (state.resolvedAt && now - state.resolvedAt < RESOLVE_TTL_MS) {
    return state.client;
  }

  const url = await resolveAdminRedisUrl();
  state.resolvedAt = now;

  if (!url) {
    if (state.client && state.client !== redis) disconnectClient(state.client);
    state.client = null;
    state.url = null;
    return null;
  }

  if (state.client && state.url === url) {
    return state.client;
  }

  if (state.client && state.client !== redis) disconnectClient(state.client);

  if (url === process.env.REDIS_URL?.trim() && redis) {
    state.client = redis;
    state.url = url;
    return redis;
  }

  const client = createRedisClient(url);
  state.client = client;
  state.url = url;
  return client;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = await getRedisClient();
  if (!client) return null;
  try {
    if (client.status === "wait") await client.connect();
    const data = await client.get(key);
    return data ? (JSON.parse(data) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
  const client = await getRedisClient();
  if (!client) return;
  try {
    if (client.status === "wait") await client.connect();
    await client.setex(key, ttlSeconds, JSON.stringify(value));
  } catch {
    // Redis unavailable. Graceful degradation
  }
}

export async function cacheDel(key: string): Promise<void> {
  const client = await getRedisClient();
  if (!client) return;
  try {
    if (client.status === "wait") await client.connect();
    await client.del(key);
  } catch {
    // ignore
  }
}

async function quitClient(client: Redis | null | undefined) {
  if (!client) return;
  try {
    await client.quit();
  } catch {
    disconnectClient(client);
  }
}

/**
 * Close Redis sockets opened by this process. Tests must call this so Node
 * does not keep the event loop alive after assertions finish.
 */
export async function closeRedisClients(): Promise<void> {
  const state = runtimeState();
  const runtimeClient = state.client;
  state.client = null;
  state.url = null;
  state.resolvedAt = 0;
  if (runtimeClient && runtimeClient !== redis) {
    await quitClient(runtimeClient);
  }
  await quitClient(redis);
  if (globalForRedis.redis) {
    globalForRedis.redis = null;
  }
}
