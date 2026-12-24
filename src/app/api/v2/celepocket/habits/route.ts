import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  checkInHabit,
  createHabit,
  getHabitStore,
  listHabits,
} from "@/services/celepocket/habits.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({
    success: true,
    data: { items: listHabits(session.user.id, getHabitStore()) },
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { title?: string; habitId?: string; checkIn?: boolean } | null;
  const store = getHabitStore();
  if (body?.checkIn && typeof body.habitId === "string") {
    const habit = checkInHabit(session.user.id, body.habitId, store);
    if (!habit) return NextResponse.json({ error: "Habit not found." }, { status: 404 });
    return NextResponse.json({ success: true, data: habit });
  }
  if (typeof body?.title !== "string" || !body.title.trim()) {
    return NextResponse.json({ error: "Provide a habit title." }, { status: 400 });
  }
  const habit = createHabit(session.user.id, body.title, store);
  return NextResponse.json({ success: true, data: habit });
}
