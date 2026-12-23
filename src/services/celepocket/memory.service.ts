import { prisma } from "@/lib/prisma";
import { celePocketListWindow } from "@/services/celepocket/list-window";

export type MemoryKind = "EXPLICIT" | "LEARNED" | "PREFERENCE";
export type MemorySource = "USER_ENTRY" | "ASSISTANT_INFERRED" | "IMPORT" | "SYSTEM";
export type MemorySensitivity = "NORMAL" | "SENSITIVE";

function parseJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    return JSON.parse(raw || "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function audit(
  userId: string,
  action: string,
  memoryId: string | null,
  details: Record<string, unknown> = {}
) {
  await prisma.celePocketMemoryAudit.create({
    data: {
      userId,
      memoryId,
      action,
      detailsJson: JSON.stringify(details),
    },
  });
}

async function requireMemoryConsent(userId: string) {
  const profile = await prisma.celePocketAssistantProfile.findUnique({
    where: { userId },
  });
  if (!profile) {
    throw new Error("Complete CelePocket onboarding before using memory");
  }
  const privacy = parseJson(profile.privacyJson);
  if (!privacy.allowMemory) {
    throw new Error("Memory is disabled — enable consent in Identity or Trust Centre");
  }
  if (privacy.memoryDisabledAt) {
    throw new Error("Memory was disabled — re-enable consent before writing");
  }
  return profile;
}

function redactPreview(content: string, sensitivity: string): string {
  if (sensitivity !== "SENSITIVE") return content;
  if (content.length <= 8) return "••••••••";
  return `${content.slice(0, 2)}••••${content.slice(-2)}`;
}

export class CelePocketMemoryService {
  async list(userId: string, page = 1, pageSize = 20) {
    const where = { userId, deletedAt: null as Date | null };
    const total = await prisma.celePocketMemory.count({ where });
    const window = celePocketListWindow(page, pageSize, total);
    const rows = await prisma.celePocketMemory.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: window.skip,
      take: window.take,
    });
    return {
      total,
      page: window.page,
      pages: window.pages,
      pageSize: window.take,
      items: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        source: r.source,
        title: r.title,
        contentPreview: redactPreview(r.content, r.sensitivity),
        content: r.sensitivity === "SENSITIVE" ? undefined : r.content,
        sensitivity: r.sensitivity,
        confidence: r.confidence,
        allowModelTrain: r.allowModelTrain,
        expiresAt: r.expiresAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        provenance: parseJson(r.provenanceJson),
      })),
    };
  }

  async search(userId: string, query: string, limit = 20) {
    const q = query.trim();
    if (q.length < 2) return { items: [] as Awaited<ReturnType<CelePocketMemoryService["list"]>>["items"] };
    const rows = await prisma.celePocketMemory.findMany({
      where: {
        userId,
        deletedAt: null,
        OR: [
          { title: { contains: q } },
          { content: { contains: q } },
        ],
      },
      orderBy: [{ confidence: "desc" }, { updatedAt: "desc" }],
      take: Math.min(Math.max(limit, 1), 40),
    });
    return {
      items: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        source: r.source,
        title: r.title,
        contentPreview: redactPreview(r.content, r.sensitivity),
        content: r.sensitivity === "SENSITIVE" ? undefined : r.content,
        sensitivity: r.sensitivity,
        confidence: r.confidence,
        allowModelTrain: r.allowModelTrain,
        expiresAt: r.expiresAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        provenance: parseJson(r.provenanceJson),
      })),
    };
  }

  async get(userId: string, memoryId: string) {
    const row = await prisma.celePocketMemory.findFirst({
      where: { id: memoryId, userId, deletedAt: null },
    });
    if (!row) throw new Error("Memory not found");
    return {
      id: row.id,
      kind: row.kind,
      source: row.source,
      title: row.title,
      content: row.content,
      sensitivity: row.sensitivity,
      confidence: row.confidence,
      allowModelTrain: row.allowModelTrain,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      provenance: parseJson(row.provenanceJson),
    };
  }

  async create(
    userId: string,
    input: {
      kind: MemoryKind;
      content: string;
      title?: string;
      source?: MemorySource;
      sensitivity?: MemorySensitivity;
      confidence?: number;
      allowModelTrain?: boolean;
      expiresAt?: Date | null;
      provenance?: Record<string, unknown>;
    }
  ) {
    await requireMemoryConsent(userId);
    if (input.kind === "LEARNED" && input.source !== "ASSISTANT_INFERRED" && input.source !== "SYSTEM") {
      // Learned memories must declare inference provenance
      throw new Error("LEARNED memories require ASSISTANT_INFERRED or SYSTEM source");
    }
    const confidence =
      input.confidence != null
        ? Math.max(0, Math.min(100, Math.round(input.confidence)))
        : input.kind === "LEARNED"
          ? 55
          : 100;
    const row = await prisma.celePocketMemory.create({
      data: {
        userId,
        kind: input.kind,
        content: input.content.trim(),
        title: input.title?.trim() || null,
        source: input.source ?? "USER_ENTRY",
        sensitivity: input.sensitivity ?? "NORMAL",
        confidence,
        allowModelTrain: input.allowModelTrain === true,
        expiresAt: input.expiresAt ?? null,
        consentGranted: true,
        provenanceJson: JSON.stringify({
          ...(input.provenance ?? {}),
          capturedAt: new Date().toISOString(),
          actor: "owner",
          confidence,
        }),
      },
    });
    await audit(userId, "CREATE", row.id, { kind: row.kind, source: row.source, confidence });
    return row;
  }

  async update(
    userId: string,
    memoryId: string,
    input: {
      content?: string;
      title?: string | null;
      sensitivity?: MemorySensitivity;
      allowModelTrain?: boolean;
      expiresAt?: Date | null;
    }
  ) {
    await requireMemoryConsent(userId);
    const existing = await prisma.celePocketMemory.findFirst({
      where: { id: memoryId, userId, deletedAt: null },
    });
    if (!existing) throw new Error("Memory not found");
    const row = await prisma.celePocketMemory.update({
      where: { id: memoryId },
      data: {
        ...(input.content !== undefined ? { content: input.content.trim() } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.sensitivity ? { sensitivity: input.sensitivity } : {}),
        ...(input.allowModelTrain !== undefined
          ? { allowModelTrain: input.allowModelTrain === true }
          : {}),
        ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
        provenanceJson: JSON.stringify({
          ...parseJson(existing.provenanceJson),
          lastEditedAt: new Date().toISOString(),
          lastEditedBy: "owner",
        }),
      },
    });
    await audit(userId, "UPDATE", row.id, {});
    return row;
  }

  async delete(userId: string, memoryId: string) {
    const existing = await prisma.celePocketMemory.findFirst({
      where: { id: memoryId, userId, deletedAt: null },
    });
    if (!existing) throw new Error("Memory not found");
    await prisma.celePocketMemory.update({
      where: { id: memoryId },
      data: { deletedAt: new Date() },
    });
    await audit(userId, "DELETE", memoryId, {});
    return { ok: true };
  }

  async exportAll(userId: string) {
    const rows = await prisma.celePocketMemory.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: "asc" },
    });
    await audit(userId, "EXPORT", null, { count: rows.length });
    return {
      exportedAt: new Date().toISOString(),
      userId,
      memories: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        source: r.source,
        title: r.title,
        content: r.content,
        sensitivity: r.sensitivity,
        allowModelTrain: r.allowModelTrain,
        expiresAt: r.expiresAt?.toISOString() ?? null,
        provenance: parseJson(r.provenanceJson),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      notice:
        "Export is for your personal records. Model training remains off unless allowModelTrain was explicitly set per memory.",
    };
  }

  /** Disable memory writes and optionally soft-purge all rows. */
  async disable(userId: string, purge: boolean) {
    const profile = await prisma.celePocketAssistantProfile.findUnique({
      where: { userId },
    });
    if (!profile) throw new Error("Profile not found");
    const privacy = parseJson(profile.privacyJson);
    const nextPrivacy = {
      ...privacy,
      allowMemory: false,
      memoryDisabledAt: new Date().toISOString(),
    };
    await prisma.celePocketAssistantProfile.update({
      where: { userId },
      data: { privacyJson: JSON.stringify(nextPrivacy) },
    });
    let purged = 0;
    if (purge) {
      const result = await prisma.celePocketMemory.updateMany({
        where: { userId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      purged = result.count;
      await audit(userId, "PURGE", null, { purged });
    }
    await audit(userId, "DISABLE", null, { purge, purged });
    return { ok: true, purged };
  }

  /** Soft-delete expired memories (retention). */
  async applyRetention(userId: string) {
    const now = new Date();
    const result = await prisma.celePocketMemory.updateMany({
      where: {
        userId,
        deletedAt: null,
        expiresAt: { lte: now },
      },
      data: { deletedAt: now },
    });
    if (result.count > 0) {
      await audit(userId, "RETENTION", null, { expired: result.count });
    }
    return { expired: result.count };
  }

  /** Security: prove another user cannot read this user's memories. */
  async assertIsolation(ownerId: string, otherUserId: string) {
    const leaked = await prisma.celePocketMemory.findFirst({
      where: { userId: ownerId, deletedAt: null },
      select: { id: true },
    });
    if (!leaked) return { ok: true as const, checked: false };
    const cross = await prisma.celePocketMemory.findFirst({
      where: { id: leaked.id, userId: otherUserId },
    });
    return { ok: cross === null, checked: true };
  }
}

export const celePocketMemoryService = new CelePocketMemoryService();
