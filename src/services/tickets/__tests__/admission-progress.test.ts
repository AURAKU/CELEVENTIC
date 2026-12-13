import test from "node:test";
import assert from "node:assert/strict";
import { summarizeIssuedLogs } from "../ticket-issuance";

test("the newest issuance log is the only set that counts", () => {
  const progress = summarizeIssuedLogs(
    [
      {
        entityId: "order-1",
        details: { credentials: [{ qrCodeId: "new-a", serial: "CV-NEW1-AAA1" }, { qrCodeId: "new-b", serial: "CV-NEW2-BBB2" }] },
      },
      {
        entityId: "order-1",
        details: { credentials: [{ qrCodeId: "old-a", serial: "CV-OLD1-AAA1" }] },
      },
      {
        entityId: "order-2",
        details: { credentials: [{ qrCodeId: "solo", serial: "CV-SOL1-CCC3" }] },
      },
    ],
    new Set(["new-a", "old-a"])
  );
  assert.deepEqual(progress.get("order-1"), { issued: 2, admitted: 1 });
  assert.deepEqual(progress.get("order-2"), { issued: 1, admitted: 0 });
});

test("a log without credentials does not borrow another order", () => {
  const progress = summarizeIssuedLogs(
    [{ entityId: null, details: { credentials: [{ qrCodeId: "x", serial: "CV-XXXX-XXXX" }] } }],
    new Set(["x"])
  );
  assert.equal(progress.size, 0);
});
