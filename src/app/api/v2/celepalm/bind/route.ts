import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getCelePalmPreferenceStore, setPreferredCelePalmCardId } from "@/lib/celepalm/preference-store";
import { listCelePalmCardStatus } from "@/services/celepalm/addon.service";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  cardId: z.string().min(8).max(80),
});

/** Bind which CeleYou public page a future palm match should open. */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a CeleYou card." }, { status: 400 });
  }

  const card = await prisma.digitalBusinessCard.findFirst({
    where: { id: parsed.data.cardId, userId: session.user.id, deletedAt: null },
    select: { id: true },
  });
  if (!card) return NextResponse.json({ error: "CeleYou card not found." }, { status: 404 });

  const preference = setPreferredCelePalmCardId(
    getCelePalmPreferenceStore(),
    session.user.id,
    card.id
  );
  const cards = await listCelePalmCardStatus(session.user.id);

  return NextResponse.json({
    success: true,
    data: { preference, cards },
  });
}
