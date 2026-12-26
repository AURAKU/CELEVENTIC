import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { adminTerminalSummary } from "@/services/celepalm/terminal.service";
import { getCelePalmPalmRoleStore } from "@/lib/celepalm/palm-management-store";
import { countActiveCameraCredentials, getCelePalmCameraCredentialStore } from "@/lib/celepalm/camera-credential-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const terminals = adminTerminalSummary();
  const palmRoles = getCelePalmPalmRoleStore().read().length;
  const cameraRows = countActiveCameraCredentials(getCelePalmCameraCredentialStore());

  return NextResponse.json({
    success: true,
    data: {
      terminals,
      enrollmentAvailability: {
        cameraCredentialRows: cameraRows,
        palmRoleRows: palmRoles,
        paymentAuthPermissionEnforced: false,
      },
      incidents: [],
      honestNote: "Admin cannot impersonate customers via biometrics. No raw samples are stored or returned.",
    },
  });
}