import net from "node:net";
import fs from "node:fs/promises";

export type MediaScanVerdict = "CLEAN" | "QUARANTINED" | "UNAVAILABLE" | "TIMEOUT" | "ERROR";

export interface MediaScanResult {
  verdict: MediaScanVerdict;
  engine: "clamd";
  detail: string;
  signature?: string;
}

const DEFAULT_SOCKET = "/home/celeadmin/apps/celeventic-scanner/run/clamd.sock";
const DEFAULT_TIMEOUT_MS = 15_000;
const INSTREAM_CHUNK = 8192;

export function resolveClamdSocketPath(): string {
  return process.env.CLAMD_SOCKET?.trim() || DEFAULT_SOCKET;
}

export function resolveMediaScanTimeoutMs(): number {
  const raw = Number(process.env.CLAMD_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  if (!Number.isFinite(raw)) return DEFAULT_TIMEOUT_MS;
  return Math.max(1_000, Math.min(30_000, Math.trunc(raw)));
}

function clamdCommand(command: string, timeoutMs: number): Promise<string> {
  const socketPath = resolveClamdSocketPath();
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ path: socketPath });
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      socket.destroy();
      reject(Object.assign(new Error("scanner_timeout"), { code: "TIMEOUT" }));
    }, timeoutMs);

    socket.on("connect", () => {
      socket.write(command.endsWith("\n") ? command : `${command}\n`);
      socket.end();
    });
    socket.on("data", (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    socket.on("end", () => {
      clearTimeout(timer);
      resolve(Buffer.concat(chunks).toString("utf8").trim());
    });
    socket.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

export function parseClamdScanReply(reply: string): MediaScanResult {
  const text = reply.trim();
  if (!text) {
    return { verdict: "ERROR", engine: "clamd", detail: "empty_scanner_reply" };
  }
  if (/\bOK$/i.test(text) && !/\bFOUND$/i.test(text)) {
    return { verdict: "CLEAN", engine: "clamd", detail: text };
  }
  const found = text.match(/:\s+(.+)\s+FOUND$/i);
  if (found) {
    return {
      verdict: "QUARANTINED",
      engine: "clamd",
      detail: text,
      signature: found[1],
    };
  }
  return { verdict: "ERROR", engine: "clamd", detail: text };
}

export async function pingMediaScanner(timeoutMs = 3_000): Promise<{
  available: boolean;
  version?: string;
  error?: string;
}> {
  try {
    const pong = await clamdCommand("PING", timeoutMs);
    if (pong !== "PONG") {
      return { available: false, error: `unexpected_ping:${pong}` };
    }
    const version = await clamdCommand("VERSION", timeoutMs);
    return { available: true, version };
  } catch (error) {
    const message = error instanceof Error ? error.message : "scanner_unavailable";
    return { available: false, error: message };
  }
}

export async function scanMediaBuffer(
  bytes: Buffer,
  timeoutMs = resolveMediaScanTimeoutMs()
): Promise<MediaScanResult> {
  const socketPath = resolveClamdSocketPath();
  return new Promise((resolve) => {
    const socket = net.createConnection({ path: socketPath });
    const chunks: Buffer[] = [];
    let settled = false;

    const finish = (result: MediaScanResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(result);
    };

    const timer = setTimeout(() => {
      finish({ verdict: "TIMEOUT", engine: "clamd", detail: "scanner_timeout" });
    }, timeoutMs);

    socket.on("connect", () => {
      socket.write("nINSTREAM\n");
      for (let offset = 0; offset < bytes.length; offset += INSTREAM_CHUNK) {
        const slice = bytes.subarray(offset, offset + INSTREAM_CHUNK);
        const header = Buffer.alloc(4);
        header.writeUInt32BE(slice.length, 0);
        socket.write(header);
        socket.write(slice);
      }
      const end = Buffer.alloc(4);
      end.writeUInt32BE(0, 0);
      socket.write(end);
      socket.end();
    });
    socket.on("data", (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    socket.on("end", () => {
      finish(parseClamdScanReply(Buffer.concat(chunks).toString("utf8")));
    });
    socket.on("error", (error) => {
      const code = (error as NodeJS.ErrnoException).code;
      finish({
        verdict: code === "TIMEOUT" ? "TIMEOUT" : "UNAVAILABLE",
        engine: "clamd",
        detail: error.message,
      });
    });
  });
}

export async function scanMediaFile(
  filePath: string,
  timeoutMs = resolveMediaScanTimeoutMs()
): Promise<MediaScanResult> {
  try {
    const bytes = await fs.readFile(filePath);
    return scanMediaBuffer(bytes, timeoutMs);
  } catch (error) {
    return {
      verdict: "ERROR",
      engine: "clamd",
      detail: error instanceof Error ? error.message : "file_unreadable",
    };
  }
}
