import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { startVendorOwnedBooking } from "@/services/celebusiness/vendor-booking-status";

export const dynamic = "force-dynamic";

/**
 * Vendor-owned booking status write. Uses marketplaceBookingService.markInProgress.
 * Does not collect a payment or run payroll.
 */
export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const data = await startVendorOwnedBooking(id, session.user.id);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Booking status update failed",
        movesMoney: false,
      },
      { status: 400 }
    );
  }
}
