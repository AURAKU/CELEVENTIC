import { NextResponse } from "next/server";
import { resolveFooterAttribution, toPublicCorporateIdentity } from "@/lib/corporate-identity/public";

export const dynamic = "force-dynamic";

/** Public, sanitized corporate identity (no draft links, no admin audit). */
export async function GET() {
  const data = toPublicCorporateIdentity();
  const footer = resolveFooterAttribution(data);
  return NextResponse.json({
    success: true,
    data: {
      confirmation: data.confirmation,
      parentCompany: {
        proposedShortName: data.parentCompany.proposedShortName,
        proposedLegalName: data.parentCompany.proposedLegalName,
      },
      footerAttribution: footer,
    },
  });
}