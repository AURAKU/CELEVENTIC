import { getRedisClient } from "@/lib/redis";

const memoryStore = new Map<string, { count: number; resetAt: number }>();

export type RateLimitRiskTier = "standard" | "high_risk";

export interface RateLimitOptions {
  /**
   * High-risk operations (authentication, 2FA verification, payout/financial
   * mutations, account recovery, NFC token revocation) fail closed in production
   * when Redis is unavailable rather than degrading to unshared process memory.
   */
  riskTier?: RateLimitRiskTier;
  /** Override to enforce fail-closed behavior regardless of NODE_ENV (e.g. tests). */
  failClosedWithoutRedis?: boolean;
}

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetAt: number;
  backend?: "redis" | "memory" | "fail_closed";
  failClosed?: boolean;
  reason?: string;
}

export async function rateLimitBackend(): Promise<"redis" | "memory"> {
  return (await getRedisClient()) ? "redis" : "memory";
}

function shouldFailClosed(options?: RateLimitOptions): boolean {
  if (options?.failClosedWithoutRedis === true) return true;
  if (options?.failClosedWithoutRedis === false) return false;
  return options?.riskTier === "high_risk" && process.env.NODE_ENV === "production";
}

/**
 * Distributed rate limiter backed by Redis with explicit fail-closed policy
 * for high-risk endpoints in production.
 *
 * Redis credentials come from Admin → Integrations (stored URL wins; env fills
 * gaps only while REDIS is enabled). Standard endpoints retain local in-memory
 * fallback for development and non-critical public reads; high-risk endpoints
 * fail closed when Redis is unreachable in production to prevent cluster-wide
 * brute-force bypass.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  options?: RateLimitOptions
): Promise<RateLimitResult> {
  const now = Date.now();
  const failClosed = shouldFailClosed(options);
  const redis = await getRedisClient();

  if (redis) {
    try {
      // ioredis lazyConnect + enableOfflineQueue:false requires an explicit connect
      // before the first command; otherwise high-risk financial endpoints fail closed.
      if (redis.status === "wait") {
        await redis.connect();
      }
      const redisKey = `rl:v2:${key}`;
      const count = await redis.incr(redisKey);
      if (count === 1) {
        await redis.expire(redisKey, windowSeconds);
      }
      const ttlMs = await redis.pttl(redisKey);
      const resetAt = now + (ttlMs > 0 ? ttlMs : windowSeconds * 1000);
      if (count > limit) {
        return { success: false, remaining: 0, resetAt, backend: "redis" };
      }
      return {
        success: true,
        remaining: Math.max(0, limit - count),
        resetAt,
        backend: "redis",
      };
    } catch {
      if (failClosed) {
        return {
          success: false,
          remaining: 0,
          resetAt: now + windowSeconds * 1000,
          backend: "fail_closed",
          failClosed: true,
          reason: "DISTRIBUTED_LIMITER_UNAVAILABLE",
        };
      }
      // Standard tier fallback to local process memory.
    }
  } else if (failClosed) {
    return {
      success: false,
      remaining: 0,
      resetAt: now + windowSeconds * 1000,
      backend: "fail_closed",
      failClosed: true,
      reason: "DISTRIBUTED_LIMITER_UNAVAILABLE",
    };
  }

  const mem = memoryStore.get(key);
  if (mem && mem.resetAt > now) {
    if (mem.count >= limit) {
      return { success: false, remaining: 0, resetAt: mem.resetAt, backend: "memory" };
    }
    mem.count += 1;
    return {
      success: true,
      remaining: limit - mem.count,
      resetAt: mem.resetAt,
      backend: "memory",
    };
  }

  const resetAt = now + windowSeconds * 1000;
  memoryStore.set(key, { count: 1, resetAt });
  return { success: true, remaining: limit - 1, resetAt, backend: "memory" };
}

/**
 * Convenience wrapper for high-risk authentication, 2FA, financial, and
 * recovery endpoints that must fail closed in production if Redis is down.
 */
export function rateLimitHighRisk(
  key: string,
  limit: number,
  windowSeconds: number,
  overrideFailClosed?: boolean
): Promise<RateLimitResult> {
  return rateLimit(key, limit, windowSeconds, {
    riskTier: "high_risk",
    failClosedWithoutRedis: overrideFailClosed,
  });
}
