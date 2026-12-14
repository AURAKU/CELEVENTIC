import test from "node:test";
import assert from "node:assert/strict";
import { MEMORYBOOK_EXPORT_API } from "@/components/funeral/memorybook-dashboard/paths";
import { downloadMemoryBookPdf } from "@/lib/memorybook-export-client";

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("downloadMemoryBookPdf refuses a draft public id without calling the network", async () => {
  const previousFetch = globalThis.fetch;
  let called = 0;
  globalThis.fetch = (async () => {
    called += 1;
    throw new Error("network should not run");
  }) as typeof fetch;
  try {
    const result = await downloadMemoryBookPdf({ publicId: "draft-local", profile: "DIGITAL" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /Publish/i);
    assert.equal(called, 0);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("downloadMemoryBookPdf refuses an empty public id without calling the network", async () => {
  const previousFetch = globalThis.fetch;
  let called = 0;
  globalThis.fetch = (async () => {
    called += 1;
    throw new Error("network should not run");
  }) as typeof fetch;
  try {
    const result = await downloadMemoryBookPdf({ publicId: "   ", profile: "PRINT" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /Publish/i);
    assert.equal(called, 0);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("downloadMemoryBookPdf surfaces create-route API message and code", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    assert.equal(url, MEMORYBOOK_EXPORT_API.collection);
    return jsonResponse(409, {
      error: "NOT_PUBLISHED",
      message: "Publish a MemoryBook revision before exporting.",
    });
  }) as typeof fetch;
  try {
    const result = await downloadMemoryBookPdf({ publicId: "mb_live_book", profile: "DIGITAL" });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.message, "Publish a MemoryBook revision before exporting.");
      assert.equal(result.code, "NOT_PUBLISHED");
    }
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("downloadMemoryBookPdf surfaces download-route API message instead of a generic fallback", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === MEMORYBOOK_EXPORT_API.collection) {
      return jsonResponse(201, {
        id: "job_abc",
        downloadToken: "one-time-token",
        status: "READY",
      });
    }
    assert.equal(url, MEMORYBOOK_EXPORT_API.download("job_abc"));
    assert.equal(
      (init?.headers as Record<string, string>)?.["x-memorybook-download-token"],
      "one-time-token"
    );
    return jsonResponse(401, {
      error: "TOKEN_INVALID",
      message: "Download token is missing or invalid.",
    });
  }) as typeof fetch;
  try {
    const result = await downloadMemoryBookPdf({ publicId: "mb_live_book", profile: "DIGITAL" });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.message, "Download token is missing or invalid.");
      assert.equal(result.code, "TOKEN_INVALID");
    }
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("downloadMemoryBookPdf uses status fallbacks when download error body is not JSON", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === MEMORYBOOK_EXPORT_API.collection) {
      return jsonResponse(201, { id: "job_ready", downloadToken: "tok", status: "READY" });
    }
    return new Response("gateway timeout", { status: 409, headers: { "Content-Type": "text/plain" } });
  }) as typeof fetch;
  try {
    const result = await downloadMemoryBookPdf({ publicId: "mb_live_book", profile: "PRINT" });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.message, "This export is not ready to download.");
      assert.equal(result.code, "409");
    }
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("downloadMemoryBookPdf returns the PDF blob when create and download succeed", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === MEMORYBOOK_EXPORT_API.collection) {
      return jsonResponse(201, { id: "job_ok", downloadToken: "tok-ok", status: "READY" });
    }
    return new Response(PDF_BYTES, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="memorybook-mb_live_book-digital.pdf"',
      },
    });
  }) as typeof fetch;
  try {
    const result = await downloadMemoryBookPdf({ publicId: "mb_live_book", profile: "DIGITAL" });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.jobId, "job_ok");
      assert.equal(result.profile, "DIGITAL");
      assert.equal(result.filename, "memorybook-mb_live_book-digital.pdf");
      assert.equal(result.blob.type, "application/pdf");
      assert.equal(result.blob.size, PDF_BYTES.byteLength);
    }
  } finally {
    globalThis.fetch = previousFetch;
  }
});
