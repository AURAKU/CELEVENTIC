import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("guest gift wallet gate", () => {
  it("keeps payment, public gift pages, and Event Guide behind the GIFT_WALLET check", () => {
    const files = [
      "src/lib/gifts/gift-guest-access.ts",
      "src/services/gifts/gift-payment.service.ts",
      "src/services/gifts/gift-campaign.service.ts",
      "src/app/api/gifts/campaign/[publicToken]/route.ts",
      "src/app/api/gifts/invite-placement/route.ts",
      "src/app/gift/[publicToken]/page.tsx",
      "src/app/event-guide/[publicToken]/page.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      assert.match(source, /assertGuestGiftPaymentsAllowed|isGuestGiftWalletEnabled/);
    }
  });
});
