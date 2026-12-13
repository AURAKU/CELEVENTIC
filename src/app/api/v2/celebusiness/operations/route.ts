import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createPrismaCeleBusinessOperationsRepository } from "@/services/celebusiness/vendor-operations.repository";
import { readCeleBusinessOperations } from "@/services/celebusiness/vendor-operations";

export const dynamic = "force-dynamic";

/**
 * Signed-in vendor's existing commercial records.
 * Does not change a booking status and does not move money.
 */
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await readCeleBusinessOperations(
      session.user.id,
      createPrismaCeleBusinessOperationsRepository()
    );
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Vendor records could not be read",
        movesMoney: false,
      },
      { status: 500 }
    );
  }
}
