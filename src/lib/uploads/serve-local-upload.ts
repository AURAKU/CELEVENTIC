import { NextResponse } from "next/server";
import { open, stat } from "fs/promises";
import path from "path";
import { resolveUploadPath } from "@/lib/uploads/file-storage";
import { parseRange } from "@/lib/uploads/range";
import {
  buildTransformStreamRaceDiagnostics,
  isTransformStreamRaceError,
} from "@/lib/runtime/transformstream-race";

/**
 * Serve a file from UPLOAD_DIR as discrete Uint8Array bodies.
 * Never pipe through Web TransformStreams.
 */

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".mpeg": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
};

function resolveMime(relative: string, ext: string): string {
  if (ext === ".webm" && relative.startsWith("music/")) return "audio/webm";
  return MIME[ext] ?? "application/octet-stream";
}

function cacheHeaders(contentType: string): Record<string, string> {
  return {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    "X-Content-Type-Options": "nosniff",
    "Content-Encoding": "identity",
  };
}

async function readSlice(filePath: string, start: number, end: number): Promise<Uint8Array> {
  const length = end - start + 1;
  const fh = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await fh.read(buffer, 0, length, start);
    return Uint8Array.from(buffer.subarray(0, bytesRead));
  } finally {
    await fh.close();
  }
}

function assertBinaryBody(body: Uint8Array): Uint8Array {
  if (!(body instanceof Uint8Array) || ArrayBuffer.isView(body) === false) {
    throw new TypeError("uploads route must return Uint8Array bodies only");
  }
  return body;
}

const MAX_FULL_BODY = 32 * 1024 * 1024;

export async function serveLocalUpload(
  req: Request,
  relative: string,
  diagnostics: { requestPath: string; routeName: string }
): Promise<NextResponse> {
  let filePath: string;
  try {
    filePath = resolveUploadPath(relative);
  } catch {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  let size: number;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    size = info.size;
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  if (size <= 0) {
    return NextResponse.json({ error: "Empty file" }, { status: 404 });
  }

  const ext = path.extname(relative).toLowerCase();
  const contentType = resolveMime(relative, ext);
  const range = parseRange(req.headers.get("range"), size);
  const headers = cacheHeaders(contentType);

  try {
    if (range) {
      const chunk = assertBinaryBody(await readSlice(filePath, range.start, range.end));
      return new NextResponse(Buffer.from(chunk), {
        status: 206,
        headers: {
          ...headers,
          "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
          "Content-Length": String(chunk.byteLength),
        },
      });
    }

    if (size > MAX_FULL_BODY) {
      return new NextResponse("Range required for large media", {
        status: 416,
        headers: {
          ...headers,
          "Content-Range": `bytes */${size}`,
        },
      });
    }

    const body = assertBinaryBody(await readSlice(filePath, 0, size - 1));
    return new NextResponse(Buffer.from(body), {
      status: 200,
      headers: {
        ...headers,
        "Content-Length": String(body.byteLength),
      },
    });
  } catch (error) {
    if (isTransformStreamRaceError(error)) {
      console.error(
        "[uploads] transformstream race while serving media",
        buildTransformStreamRaceDiagnostics({
          error,
          requestPath: diagnostics.requestPath,
          requestMethod: req.method,
          routeName: diagnostics.routeName,
          mediaUrl: diagnostics.requestPath,
          routeType: "route",
        })
      );
    } else {
      console.error("[uploads] serve failed", {
        relative,
        message: error instanceof Error ? error.message : "unknown",
        processVersion: process.version,
        runtime: "nodejs",
      });
    }
    return NextResponse.json({ error: "Failed to read file" }, { status: 500 });
  }
}
