/**
 * Deterministic daily briefing from CelePocket tasks and the local calendar.
 * Every item is retrieved from the signed-in person's records. Nothing is invented.
 */

import { celePocketCalendarService } from "@/services/celepocket/calendar.service";
import { celePocketTaskService } from "@/services/celepocket/task.service";

export type BriefingItem = {
  kind: "task" | "calendar";
  id: string;
  title: string;
  when: string | null;
  source: "retrieved";
};

export type CelePocketBriefing = {
  generated: false;
  retrieved: true;
  remoteModelRan: false;
  timezone: string;
  date: string;
  tasksDue: BriefingItem[];
  calendar: BriefingItem[];
  summary: string;
};

export async function buildCelePocketBriefing(
  userId: string,
  now = new Date()
): Promise<CelePocketBriefing> {
  const date = now.toISOString().slice(0, 10);
  const [tasks, calendar] = await Promise.all([
    celePocketTaskService.list(userId, 1, 20),
    celePocketCalendarService.listView(userId, { view: "day", anchor: now, timezone: "Africa/Accra" }),
  ]);

  const open = tasks.items.filter((row) => row.status === "OPEN" || row.status === "IN_PROGRESS");
  const tasksDue: BriefingItem[] = open
    .filter((row) => {
      const when = row.dueAt ?? row.remindAt;
      return !when || when.slice(0, 10) <= date;
    })
    .slice(0, 12)
    .map((row) => ({
      kind: "task",
      id: row.id,
      title: row.title,
      when: row.dueAt ?? row.remindAt,
      source: "retrieved",
    }));

  const calendarItems: BriefingItem[] = calendar.items.map((row) => ({
    kind: "calendar",
    id: row.id,
    title: row.title,
    when: row.startsAt instanceof Date ? row.startsAt.toISOString() : String(row.startsAt),
    source: "retrieved",
  }));

  const summary =
    tasksDue.length === 0 && calendarItems.length === 0
      ? "Nothing is due on your local CelePocket records today. This briefing does not invent appointments."
      : `Retrieved ${tasksDue.length} open task${tasksDue.length === 1 ? "" : "s"} and ${calendarItems.length} local calendar item${calendarItems.length === 1 ? "" : "s"}.`;

  return {
    generated: false,
    retrieved: true,
    remoteModelRan: false,
    timezone: "Africa/Accra",
    date,
    tasksDue,
    calendar: calendarItems,
    summary,
  };
}
