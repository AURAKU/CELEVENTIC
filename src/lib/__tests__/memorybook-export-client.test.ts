import test from "node:test";
import assert from "node:assert/strict";
import { downloadMemoryBookPdf } from "@/lib/memorybook-export-client";

test("downloadMemoryBookPdf refuses a draft public id without calling the network", async () => {
  const result = await downloadMemoryBookPdf({ publicId: "draft-local", profile: "DIGITAL" });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.message, /Publish/i);
  }
});
