import test from "node:test";
import assert from "node:assert/strict";
import { CeleWalletError } from "@/lib/celewallet/pg-pool";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import {
  customerRequestProblem,
  customerWalletMessage,
} from "@/lib/celewallet/customer-messages";

test("customer wallet messages stay accurate and hide infrastructure", () => {
  assert.equal(
    customerWalletMessage(
      "DATABASE_UNAVAILABLE",
      "CELEWALLET_DATABASE_URL must be explicitly configured in production."
    ),
    "Your wallet is temporarily unavailable. Please try again later."
  );
  assert.equal(
    customerWalletMessage(
      "INSUFFICIENT_FUNDS",
      "Insufficient funds on LIABILITY (AVAILABLE): available 10, requested delta -50."
    ),
    "You don’t have enough in your wallet for this payment."
  );
  assert.equal(
    customerWalletMessage(
      "IDEMPOTENCY_PAYLOAD_MISMATCH",
      "Idempotency key already used with a different transfer payload."
    ),
    "This request has already been processed."
  );
  assert.equal(
    customerWalletMessage("AUTH_TOKEN_EXPIRED", "Authorization token has expired. Re-enter your PIN."),
    "Please enter your PIN again to continue."
  );
  assert.match(
    customerWalletMessage("PIN_INVALID", "Incorrect Payment PIN (2 attempt(s) remaining)."),
    /2 tries remaining/
  );
  assert.equal(
    customerWalletMessage("VALIDATION_ERROR", "You cannot transfer funds to yourself."),
    "You can’t send money to yourself."
  );
  assert.equal(customerRequestProblem("Expected number, received string"), "Please check the information you’ve entered.");
  assert.equal(
    customerWalletMessage("INTERNAL_ERROR", "User was denied access on the database `(not available)`"),
    "We couldn’t complete that. Please try again."
  );
});

test("customer wallet HTTP errors omit readiness and operator guidance", async () => {
  const res = celeWalletErrorResponse(
    new CeleWalletError(
      "DATABASE_UNAVAILABLE",
      "CELEWALLET_DATABASE_URL must be explicitly configured in production.",
      503
    )
  );
  const body = await res.json();
  assert.equal(res.status, 503);
  assert.equal(body.error, "Your wallet is temporarily unavailable. Please try again later.");
  assert.equal(body.code, "DATABASE_UNAVAILABLE");
  assert.equal(body.readiness, undefined);
  assert.equal(body.details, undefined);
  assert.equal(JSON.stringify(body).includes("PostgreSQL"), false);
  assert.equal(JSON.stringify(body).includes("Hostinger"), false);
});

test("customer wallet HTTP errors hide database denial details", async () => {
  const res = celeWalletErrorResponse(new Error("User was denied access on the database `(not available)`"));
  const body = await res.json();
  assert.equal(res.status, 503);
  assert.equal(body.code, "DATABASE_UNAVAILABLE");
  assert.equal(body.error, "Your wallet is temporarily unavailable. Please try again later.");
  assert.equal(JSON.stringify(body).includes("denied access"), false);
  assert.equal(JSON.stringify(body).includes("not available"), false);
});

test("operator wallet HTTP errors keep readiness for the admin desk", async () => {
  const res = celeWalletErrorResponse(
    new CeleWalletError("DATABASE_UNAVAILABLE", "CELEWALLET_DATABASE_URL must be explicitly configured in production.", 503),
    "operator"
  );
  const body = await res.json();
  assert.equal(body.error, "CELEWALLET_DATABASE_URL must be explicitly configured in production.");
  assert.ok(body.readiness?.operatorGuidance?.length);
});
