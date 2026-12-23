import { prisma } from "@/lib/prisma";
import { celePocketCalendarService } from "@/services/celepocket/calendar.service";
import { celePocketListWindow } from "@/services/celepocket/list-window";
import { parseRecurrenceJson } from "@/services/celepocket/recurrence";

export type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type TaskStatus = "OPEN" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type PlanningHorizon = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

/** Local calendar block for a task. External providers are not contacted. */
export function taskScheduleWindow(
  dueAt: Date | null | undefined,
  remindAt: Date | null | undefined
): { startsAt: Date; endsAt: Date } | null {
  const startsAt = remindAt ?? dueAt ?? null;
  if (!startsAt) return null;
  const due = dueAt ?? null;
  let endsAt =
    due && due.getTime() > startsAt.getTime()
      ? due
      : new Date(startsAt.getTime() + 30 * 60 * 1000);
  if (endsAt.getTime() <= startsAt.getTime()) {
    endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);
  }
  return { startsAt, endsAt };
}

function normalizeRecurrence(raw: string | null): string | null {
  if (raw === null || raw === "") return null;
  const parsed = parseRecurrenceJson(raw);
  return parsed ? JSON.stringify(parsed) : null;
}

export class CelePocketTaskService {
  async list(userId: string, page = 1, pageSize = 30, status?: TaskStatus) {
    const where = {
      userId,
      deletedAt: null as Date | null,
      ...(status ? { status } : {}),
    };
    const total = await prisma.celePocketTask.count({ where });
    const window = celePocketListWindow(page, pageSize, total);
    const rows = await prisma.celePocketTask.findMany({
      where,
      orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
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
        title: r.title,
        notes: r.notes,
        priority: r.priority,
        status: r.status,
        dueAt: r.dueAt?.toISOString() ?? null,
        remindAt: r.remindAt?.toISOString() ?? null,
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
      remindAt?: Date | null;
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

    const created = await prisma.celePocketTask.create({
      data: {
        userId,
        title: input.title.trim(),
        notes: input.notes?.trim() || null,
        priority: input.priority ?? "NORMAL",
        dueAt: input.dueAt ?? null,
        remindAt: input.remindAt ?? null,
        timezone: input.timezone ?? "Africa/Accra",
        recurrenceJson:
          input.recurrenceJson === undefined
            ? null
            : normalizeRecurrence(input.recurrenceJson),
        planningHorizon: input.planningHorizon ?? null,
        parentTaskId: input.parentTaskId ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });
    await this.scheduleLocalBlock(userId, created);
    return created;
  }

  /** Writes a private local calendar block. Does not call Google or Microsoft. */
  async scheduleLocalBlock(
    userId: string,
    task: { id: string; title: string; notes: string | null; dueAt: Date | null; remindAt: Date | null; timezone: string }
  ) {
    const window = taskScheduleWindow(task.dueAt, task.remindAt);
    if (!window) return null;
    return celePocketCalendarService.createEvent(userId, {
      title: task.title,
      kind: "APPOINTMENT",
      notes: task.notes ?? undefined,
      startsAt: window.startsAt,
      endsAt: window.endsAt,
      timezone: task.timezone,
      linkedTaskId: task.id,
      privacy: "PRIVATE",
      idempotencyKey: `task-block-${task.id}`,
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
      remindAt?: Date | null;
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
        ...(input.remindAt !== undefined ? { remindAt: input.remindAt } : {}),
        ...(input.timezone ? { timezone: input.timezone } : {}),
        ...(input.recurrenceJson !== undefined
          ? { recurrenceJson: normalizeRecurrence(input.recurrenceJson) }
          : {}),
        ...(input.planningHorizon !== undefined
          ? { planningHorizon: input.planningHorizon }
          : {}),
        completedAt,
      },
    });
  }

  /** Due reminders in a window — notification delivery remains preference-gated. */
  async dueReminders(userId: string, now = new Date(), withinMinutes = 15) {
    const until = new Date(now.getTime() + withinMinutes * 60_000);
    return prisma.celePocketTask.findMany({
      where: {
        userId,
        deletedAt: null,
        status: { in: ["OPEN", "IN_PROGRESS"] },
        remindAt: { gte: now, lte: until },
      },
      orderBy: { remindAt: "asc" },
      take: 50,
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
