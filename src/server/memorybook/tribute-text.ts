/**
 * Text a family approved for the published book.
 * Contributor ids, emails, and review notes are not tribute copy.
 */

const TEXT_KEYS = ["text", "message", "body", "content", "tribute"] as const;

export function tributeText(payload: unknown): string | null {
  if (typeof payload === "string") {
    const text = payload.trim();
    return text || null;
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const record = payload as Record<string, unknown>;
  for (const key of TEXT_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/** Approved lines frozen into a published snapshot. Pending and rejected lines are omitted. */
export function publishedTributeLines(contributions: unknown): string[] {
  if (!Array.isArray(contributions)) return [];
  const lines: string[] = [];
  for (const item of contributions) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const status = typeof row.status === "string" ? row.status : "";
    if (status === "REJECTED" || status === "PENDING" || status === "REVISION_REQUESTED") continue;
    if (status && status !== "APPROVED") continue;
    const text = tributeText(row.payload);
    if (text) lines.push(text);
  }
  return lines;
}
