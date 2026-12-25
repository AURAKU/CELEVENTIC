import { serveLocalUpload } from "@/lib/uploads/serve-local-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Legacy and Nginx-proxy media path. Always read from UPLOAD_DIR.
 *
 * Do not 307 to `/uploads/` and hope Next.js `public/` contains customer files.
 * Production overlays extract an empty `public/uploads`; originals stay in the
 * persistent upload directory. Redirecting produced live CeleYou 404s.
 */
async function handle(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const relative = segments.map((s) => decodeURIComponent(s)).join("/");
  return serveLocalUpload(req, relative, {
    requestPath: `/api/uploads/${relative}`,
    routeName: "api/uploads/[...path]",
  });
}

export const GET = handle;
export const HEAD = handle;
