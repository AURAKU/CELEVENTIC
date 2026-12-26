import { randomUUID } from "node:crypto";
import { createAuditLog } from "@/lib/audit";
import {
  getCorporateIdentityStore,
  sanitizeCorporateIdentityDocument,
} from "@/lib/corporate-identity/store";
import type { CorporateIdentityDocument } from "@/lib/corporate-identity/types";
import { storeUploadFile } from "@/lib/uploads/file-storage";

const PORTRAIT_MAX_BYTES = 6 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

function appendFileAudit(
  doc: CorporateIdentityDocument,
  userId: string,
  summary: string
): CorporateIdentityDocument {
  const entry = {
    at: new Date().toISOString(),
    userId,
    action: "UPDATE",
    summary,
  };
  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    auditTrail: [...doc.auditTrail, entry].slice(-80),
  };
}

export async function readCorporateIdentityAdmin() {
  return getCorporateIdentityStore().read();
}

export async function saveCorporateIdentityAdmin(
  next: CorporateIdentityDocument,
  userId: string,
  summary: string
) {
  const store = getCorporateIdentityStore();
  const clean = sanitizeCorporateIdentityDocument(next);
  const withAudit = appendFileAudit(clean, userId, summary);
  store.write(withAudit);
  await createAuditLog({
    userId,
    action: "UPDATE",
    entity: "corporate_identity",
    entityId: "file",
    details: { summary },
  });
  return withAudit;
}

export async function patchCorporateIdentityAdmin(
  patch: Partial<CorporateIdentityDocument> & {
    confirmation?: Partial<CorporateIdentityDocument["confirmation"]>;
  },
  userId: string,
  opts: { superAdmin: boolean }
) {
  const current = getCorporateIdentityStore().read();
  let next: CorporateIdentityDocument = { ...current, ...patch };

  if (patch.confirmation) {
    const c = patch.confirmation;
    const merged = { ...current.confirmation, ...c };
    if (
      (c.legalRelationshipConfirmed !== undefined || c.founderAppointmentsConfirmed !== undefined) &&
      !opts.superAdmin
    ) {
      throw new Error("Only super administrators may change legal confirmation flags.");
    }
    const now = new Date().toISOString();
    if (c.legalRelationshipConfirmed === true && !current.confirmation.legalRelationshipConfirmed) {
      merged.legalRelationshipConfirmedAt = now;
      merged.legalRelationshipConfirmedByUserId = userId;
    }
    if (c.founderAppointmentsConfirmed === true && !current.confirmation.founderAppointmentsConfirmed) {
      merged.founderAppointmentsConfirmedAt = now;
      merged.founderAppointmentsConfirmedByUserId = userId;
    }
    if (c.legalRelationshipConfirmed === false) {
      merged.legalRelationshipConfirmedAt = null;
      merged.legalRelationshipConfirmedByUserId = null;
    }
    if (c.founderAppointmentsConfirmed === false) {
      merged.founderAppointmentsConfirmedAt = null;
      merged.founderAppointmentsConfirmedByUserId = null;
    }
    next.confirmation = merged;
  }

  return saveCorporateIdentityAdmin(next, userId, "Corporate identity updated");
}

export async function uploadCorporatePortrait(
  profileId: string,
  file: File,
  userId: string
): Promise<{ url: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Portrait must be PNG, JPEG, or WebP.");
  }
  if (file.size > PORTRAIT_MAX_BYTES) {
    throw new Error("Portrait must be 6 MB or smaller.");
  }
  const doc = getCorporateIdentityStore().read();
  const idx = doc.leadership.findIndex((p) => p.id === profileId);
  if (idx < 0) throw new Error("Leadership profile not found.");

  const ext = file.type === "image/png" ? ".png" : file.type === "image/webp" ? ".webp" : ".jpg";
  const name = `${doc.leadership[idx].slug}-${randomUUID().slice(0, 8)}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { url } = await storeUploadFile("corporate-identity", "portraits", name, buffer);

  const leadership = [...doc.leadership];
  leadership[idx] = { ...leadership[idx], portraitMediaUrl: url };
  await saveCorporateIdentityAdmin({ ...doc, leadership }, userId, `Portrait uploaded for ${profileId}`);
  return { url };
}

export async function uploadPressBrandAsset(
  kind: "primary" | "icon",
  file: File,
  userId: string
): Promise<{ url: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Brand asset must be PNG, JPEG, or WebP.");
  }
  if (file.size > PORTRAIT_MAX_BYTES) {
    throw new Error("Brand asset must be 6 MB or smaller.");
  }
  const doc = getCorporateIdentityStore().read();
  const ext = file.type === "image/png" ? ".png" : file.type === "image/webp" ? ".webp" : ".jpg";
  const name = `press-${kind}-${randomUUID().slice(0, 8)}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { url } = await storeUploadFile("corporate-identity", "press", name, buffer);

  const pressKit = { ...doc.pressKit };
  if (kind === "primary") pressKit.primaryLogoPath = url;
  else pressKit.iconLogoPath = url;

  await saveCorporateIdentityAdmin({ ...doc, pressKit }, userId, `Press ${kind} logo uploaded`);
  return { url };
}