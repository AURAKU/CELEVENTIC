import { NextResponse } from "next/server";
import { requireAdminSession, requireSuperAdminSession } from "@/lib/require-admin";
import {
  patchCorporateIdentityAdmin,
  readCorporateIdentityAdmin,
  uploadCorporatePortrait,
  uploadPressBrandAsset,
} from "@/lib/corporate-identity/admin-service";
import type { CorporateIdentityDocument } from "@/lib/corporate-identity/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const data = await readCorporateIdentityAdmin();
  return NextResponse.json({ success: true, data });
}

export async function PATCH(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => null)) as Partial<CorporateIdentityDocument> | null;
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  try {
    const superSession = await requireSuperAdminSession();
    const data = await patchCorporateIdentityAdmin(body, session.user.id, {
      superAdmin: Boolean(superSession),
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Update failed";
    const status = message.includes("super administrators") ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart form" }, { status: 400 });

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400 });
  }

  const purpose = String(form.get("purpose") ?? "portrait");
  const profileId = String(form.get("profileId") ?? "").trim();

  try {
    if (purpose === "press-primary") {
      const result = await uploadPressBrandAsset("primary", file, session.user.id);
      return NextResponse.json({ success: true, data: result });
    }
    if (purpose === "press-icon") {
      const result = await uploadPressBrandAsset("icon", file, session.user.id);
      return NextResponse.json({ success: true, data: result });
    }
    if (!profileId) {
      return NextResponse.json({ error: "profileId required for portrait upload" }, { status: 400 });
    }
    const result = await uploadCorporatePortrait(profileId, file, session.user.id);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}