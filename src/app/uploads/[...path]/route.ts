import { serveLocalUpload } from "@/lib/uploads/serve-local-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Canonical browser path for customer media (`/uploads/...`).
 *
 * Overlay extracts ship an empty `public/uploads` placeholder. Persistent files
 * live in UPLOAD_DIR. This route serves those originals so CeleYou profiles,
 * invitations, tickets, and Memory Vault keep working without Nginx, and without
 * replacing customer images.
 */
async function handle(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const relative = segments.map((s) => decodeURIComponent(s)).join("/");
  return serveLocalUpload(req, relative, {
    requestPath: `/uploads/${relative}`,
    routeName: "uploads/[...path]",
  });
}

export const GET = handle;
export const HEAD = handle;
