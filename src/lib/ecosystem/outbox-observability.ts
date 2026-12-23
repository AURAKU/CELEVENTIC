/**
 * Shared durable-event observability helpers.
 * Outbox failures must never be silent when domain delivery depends on them.
 */

export type OutboxPublishAttempt = {
  recipientUserId: string;
  ok: boolean;
  deduplicated?: boolean;
  streamSeq?: number;
  error?: string;
};

export function summarizeOutboxAttempts(attempts: OutboxPublishAttempt[]) {
  const failed = attempts.filter((a) => !a.ok);
  return {
    attempted: attempts.length,
    succeeded: attempts.length - failed.length,
    failed: failed.length,
    failures: failed.map((f) => ({
      recipientUserId: f.recipientUserId,
      error: f.error ?? "unknown",
    })),
    /** Message row may exist while realtime delivery is pending/failed */
    durableFanoutComplete: failed.length === 0,
  };
}

export function logOutboxFailures(
  context: string,
  summary: ReturnType<typeof summarizeOutboxAttempts>
) {
  if (summary.failed === 0) return;
  console.error(
    `[ecosystem.outbox] ${context}: ${summary.failed}/${summary.attempted} fan-out persist failures`,
    summary.failures
  );
}
