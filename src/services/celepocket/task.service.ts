import { prisma } from "@/lib/prisma";

export type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type TaskStatus = "OPEN" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type PlanningHorizon = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export class CelePocketTaskService {
  async list(userId: string, page = 1, pageSize = 30, status?: TaskStatus) {
    const take = Math.min(Math.max(pageSize, 1), 50);
    const skip = (Math.max(page, 1) - 1) * take;
    const where = {
      userId,
      deletedAt: null as Date | null,
      ...(status ? { status } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.celePocketTask.findMany({
        where,
        orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
        skip,
        take,
      }),
      prisma.celePocketTask.count({ where }),
    ]);
    return {
      total,
      page,
      pageSize: take,
      items: rows.map((r) => ({
        id: r.id,
        title: r.title,
        notes: r.notes,
        priority: r.priority,
        status: r.status,
        dueAt: r.dueAt?.toISOString() ?? null,
        timezone: r.timezone,
        recurrenceJson: r.recurrenceJson,
        planningHorizon: r.planningHorizon,
        parentTaskId: r.parentTaskId,
        completedAt: r.completedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  }

  async create(
    userId: string,
    input: {
      title: string;
      notes?: string;
      priority?: TaskPriority;
      dueAt?: Date | null;
      timezone?: string;
      recurrenceJson?: string | null;
      planningHorizon?: PlanningHorizon | null;
      parentTaskId?: string | null;
      idempotencyKey?: string | null;
    }
  ) {
    // Ensure profile exists (onboarding)
    const profile = await prisma.celePocketAssistantProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      throw new Error("Complete CelePocket onboarding before creating tasks");
    }

    if (input.idempotencyKey) {
      const existing = await prisma.celePocketTask.findFirst({
        where: { userId, idempotencyKey: input.idempotencyKey },
      });
      if (existing) return existing;
    }

    if (input.parentTaskId) {
      const parent = await prisma.celePocketTask.findFirst({
        where: { id: input.parentTaskId, userId, deletedAt: null },
      });
      if (!parent) throw new Error("Parent task not found");
    }

    return prisma.celePocketTask.create({
      data: {
        userId,
        title: input.title.trim(),
        notes: input.notes?.trim() || null,
        priority: input.priority ?? "NORMAL",
        dueAt: input.dueAt ?? null,
        timezone: input.timezone ?? "Africa/Accra",
        recurrenceJson: input.recurrenceJson ?? null,
        planningHorizon: input.planningHorizon ?? null,
        parentTaskId: input.parentTaskId ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });
  }

  async update(
    userId: string,
    taskId: string,
    input: {
      title?: string;
      notes?: string | null;
      priority?: TaskPriority;
      status?: TaskStatus;
      dueAt?: Date | null;
      timezone?: string;
      recurrenceJson?: string | null;
      planningHorizon?: PlanningHorizon | null;
    }
  ) {
    const existing = await prisma.celePocketTask.findFirst({
      where: { id: taskId, userId, deletedAt: null },
    });
    if (!existing) throw new Error("Task not found");

    const nextStatus = input.status ?? existing.status;
    const completedAt =
      nextStatus === "DONE"
        ? existing.completedAt ?? new Date()
        : nextStatus === "CANCELLED"
          ? existing.completedAt
          : null;

    return prisma.celePocketTask.update({
      where: { id: taskId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.priority ? { priority: input.priority } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.dueAt !== undefined ? { dueAt: input.dueAt } : {}),
        ...(input.timezone ? { timezone: input.timezone } : {}),
        ...(input.recurrenceJson !== undefined
          ? { recurrenceJson: input.recurrenceJson }
          : {}),
        ...(input.planningHorizon !== undefined
          ? { planningHorizon: input.planningHorizon }
          : {}),
        completedAt,
      },
    });
  }

  async delete(userId: string, taskId: string) {
    const existing = await prisma.celePocketTask.findFirst({
      where: { id: taskId, userId, deletedAt: null },
    });
    if (!existing) throw new Error("Task not found");
    await prisma.celePocketTask.update({
      where: { id: taskId },
      data: { deletedAt: new Date(), status: "CANCELLED" },
    });
    return { ok: true };
  }
}

export const celePocketTaskService = new CelePocketTaskService();
