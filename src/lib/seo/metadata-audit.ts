import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export type MetadataAuditFinding = {
  route: string;
  issue: "missing_page_metadata" | "missing_generate_metadata" | "client_only_page";
  detail: string;
};

/**
 * Lightweight in-repo audit of app routes without crawling production.
 * Used by Admin Growth / CelePocket insights — not a substitute for GSC.
 */
export function auditAppRouteMetadata(appRoot = join(process.cwd(), "src/app")): MetadataAuditFinding[] {
  const findings: MetadataAuditFinding[] = [];
  const publicCandidates = [
    "discover/page.tsx",
    "invitations/page.tsx",
    "invitations/catalogue/page.tsx",
    "tickets/catalogue/page.tsx",
    "templates/page.tsx",
    "events/[slug]/page.tsx",
  ];

  for (const rel of publicCandidates) {
    const full = join(appRoot, rel);
    if (!existsSync(full)) continue;
    const source = readFileSync(full, "utf8");
    const route = "/" + rel.replace("/page.tsx", "").replace("[slug]", ":slug");
    if (source.includes('"use client"') && !source.includes("generateMetadata")) {
      findings.push({
        route,
        issue: "client_only_page",
        detail: "Public route is client-rendered without generateMetadata — crawlers may miss unique titles/descriptions.",
      });
      continue;
    }
    const hasMeta =
      source.includes("export const metadata") || source.includes("export async function generateMetadata");
    if (!hasMeta) {
      findings.push({
        route,
        issue: "missing_page_metadata",
        detail: "No static metadata or generateMetadata export detected.",
      });
    }
  }

  return findings;
}