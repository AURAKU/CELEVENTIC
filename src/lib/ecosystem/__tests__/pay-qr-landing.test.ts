import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { isEcosystemQrToken, qrNamespaceMayAuthorizeDebit } from "../qr-namespaces";
import { payQrContinueHref, payQrHttpsPath } from "../pay-qr-landing";

describe("CelePay receive QR landing", () => {
  it("never treats a receive, merchant, request, or invoice code as debit authority", () => {
    assert.equal(qrNamespaceMayAuthorizeDebit("personal_receive"), false);
    assert.equal(qrNamespaceMayAuthorizeDebit("merchant_receive"), false);
    assert.equal(qrNamespaceMayAuthorizeDebit("fixed_request"), false);
    assert.equal(qrNamespaceMayAuthorizeDebit("invoice"), false);
    assert.equal(isEcosystemQrToken("usr_42_abc"), true);
    assert.equal(isEcosystemQrToken("../secret"), false);
    assert.equal(payQrHttpsPath("personal_receive", "usr_42_abc"), "/pay/r/usr_42_abc");
    assert.equal(payQrHttpsPath("personal_receive", ".."), null);
    const continueHref = payQrContinueHref("personal_receive", "usr_42_abc");
    assert.ok(continueHref?.includes("action=send"));
    assert.ok(continueHref?.includes(encodeURIComponent("cele://v1/pay-receive/usr_42_abc")));
  });

  it("landing pages exist and do not post a payment", () => {
    const landing = readFileSync(new URL("../../../components/ecosystem/pay-qr-landing.tsx", import.meta.url), "utf8");
    assert.match(landing, /PayQrLanding/);
    assert.equal(/initialize|charge|debit|settleIntent/.test(landing), false);
    for (const file of ["r", "m", "f", "i"]) {
      const page = readFileSync(
        new URL(`../../../app/pay/${file}/[token]/page.tsx`, import.meta.url),
        "utf8"
      );
      assert.match(page, /PayQrLanding/);
    }
  });
});
