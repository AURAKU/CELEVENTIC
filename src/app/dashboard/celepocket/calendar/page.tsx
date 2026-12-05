import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { CalendarClient } from "./calendar-client";

export const dynamic = "force-dynamic";

export default async function CelePocketCalendarPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepocket/calendar");

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">CP-4</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Calendar</h1>
        <p className="text-sm text-slate-600">
          Personal local calendar. Google/Microsoft stay disconnected until OAuth is authorized —
          never simulated.
        </p>
        <Link href="/dashboard/celepocket" className="text-xs font-semibold text-sky-700">
          ← CelePocket
        </Link>
      </div>
      <CalendarClient />
    </div>
  );
}
