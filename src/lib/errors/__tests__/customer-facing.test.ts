import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CUSTOMER_GENERIC,
  CUSTOMER_INSUFFICIENT_BALANCE,
  CUSTOMER_PAYMENT_START,
  CUSTOMER_SERVICE_UNAVAILABLE,
  customerFacingMessage,
  customerFacingPaymentMessage,
} from "../customer-facing";

describe("customer-facing errors", () => {
  it("does not expose live-charge guard or sqlite paths", () => {
    assert.equal(
      customerFacingPaymentMessage(
        new Error("This database is a local copy. Live provider checkout is refused. [paycorr_ab12]")
      ),
      CUSTOMER_PAYMENT_START
    );
    assert.equal(
      customerFacingPaymentMessage(new Error("file:/home/celeadmin/apps/celeventic-production/prisma/production.db")),
      CUSTOMER_PAYMENT_START
    );
    assert.equal(customerFacingMessage(new Error("PrismaClientKnownRequestError")), CUSTOMER_GENERIC);
  });

  it("maps missing provider config without leaking env instructions", () => {
    assert.equal(
      customerFacingPaymentMessage(new Error("Paystack not configured. Add PAYSTACK_SECRET_KEY to .env")),
      CUSTOMER_SERVICE_UNAVAILABLE
    );
  });

  it("keeps insufficient-balance wording accurate", () => {
    assert.equal(
      customerFacingPaymentMessage(new Error("Insufficient available balance")),
      CUSTOMER_INSUFFICIENT_BALANCE
    );
  });
});
