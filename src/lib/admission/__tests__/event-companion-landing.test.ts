import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("event companion QR landing", () => {
  it("keeps the auto-provisioned companion QR on a real public page", () => {
    const page = readFileSync(
      join(process.cwd(), "src/app/event-companion/[publicToken]/page.tsx"),
      "utf8"
    );
    const qr = readFileSync(join(process.cwd(), "src/services/qr-hub/event-qr-link.service.ts"), "utf8");
    assert.match(qr, /path: "\/event-companion"/);
    assert.match(page, /COMPANION_LANDING/);
    assert.match(page, /Admission required for personal details/);
    assert.doesNotMatch(page, /seatLabel|giftPublicToken|availableMinor/);
  });
});
