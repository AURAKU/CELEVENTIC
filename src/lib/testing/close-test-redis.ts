/**
 * Lifecycle-aware Redis teardown for node:test.
 *
 * ioredis `quit()` sends a QUIT command and waits for a reply. That hangs
 * forever on never-connected (`wait`), reconnecting, or already-closed
 * clients — which is why CI run 51411649878 stalled after a failed `before()`.
 * `disconnect()` is safe for those states and does not reopen the socket.
 */

export type RedisLifecycleClient = {
  status: string;
  quit: () => Promise<unknown>;
  disconnect: (reconnect?: boolean) => void;
};

const GRACEFUL_QUIT_STATUSES = new Set(["ready", "connect"]);
const ALREADY_CLOSED_STATUSES = new Set(["end", "close"]);

export async function closeTestRedisClient(
  client: RedisLifecycleClient | null | undefined
): Promise<void> {
  if (!client) return;

  const status = client.status;
  if (ALREADY_CLOSED_STATUSES.has(status)) return;

  if (GRACEFUL_QUIT_STATUSES.has(status)) {
    try {
      await client.quit();
      return;
    } catch {
      // Fall through to a hard disconnect.
    }
  }

  try {
    client.disconnect(false);
  } catch {
    // never-connected, reconnecting, or already tearing down
  }
}
