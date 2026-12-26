import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { ensureHardwareCartToken, readHardwareCartToken } from "@/lib/celeyou-hardware/cart-cookie";
import { addCartItem, getCart, updateCart } from "@/services/celeyou-hardware/commerce.service";

export const dynamic = "force-dynamic";

const personalizationSchema = z
  .object({
    profileMode: z.enum(["existing", "create_after", "assign_after", "gift"]),
    digitalCardId: z.string().nullable(),
    displayName: z.string().max(80),
    title: z.string().max(120),
    company: z.string().max(120),
    photoUrl: z.string().max(800).nullable(),
    logoUrl: z.string().max(800).nullable(),
    finishId: z.string().nullable(),
    cardholderName: z.string().max(80),
    giftRecipientEmail: z.string().email().nullable(),
    corporateRows: z.array(
      z.object({
        displayName: z.string().max(80),
        title: z.string().max(120),
        email: z.string().max(160),
      })
    ),
  })
  .nullable()
  .optional();

async function owner() {
  const session = await getSession();
  const guestToken = session?.user?.id ? await readHardwareCartToken() : await ensureHardwareCartToken();
  return { userId: session?.user?.id ?? null, guestToken: session?.user?.id ? null : guestToken };
}

export async function GET() {
  const who = await owner();
  const data = await getCart(who);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const who = await owner();
  const body = await req.json().catch(() => null);
  const parsed = z
    .object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1).max(500).default(1),
      finishId: z.string().nullable().optional(),
      personalization: personalizationSchema,
    })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart item." }, { status: 400 });
  }
  try {
    const data = await addCartItem({ ...who, ...parsed.data });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not add item." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  const who = await owner();
  const body = await req.json().catch(() => null);
  try {
    const data = await updateCart({ ...who, ...(body ?? {}) });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update cart." },
      { status: 400 }
    );
  }
}
