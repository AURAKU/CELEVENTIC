import test from "node:test";
import assert from "node:assert/strict";
import {
  readCelePassAdmissionCredential,
  type StoredTicketAdmission,
} from "../admission-credential";

const SECRET = "already-stored-qr-secret";

function stored(overrides: Partial<StoredTicketAdmission> = {}): StoredTicketAdmission {
  return {
    id: "ticket-1",
    status: "PAID",
    eventId: "event-1",
    userId: "owner-1",
    organizerId: "organizer-1",
    organizationMemberIds: [],
    orderUserIds: [],
    qrToken: SECRET,
    ...overrides,
  };
}

test("returns stored status and event id for the ticket owner", async () => {
  const row = stored();
  let calls = 0;
  const result = await readCelePassAdmissionCredential("owner-1", "ticket-1", async (userId, ticketId) => {
    calls += 1;
    assert.equal(userId, "owner-1");
    assert.equal(ticketId, "ticket-1");
    return row;
  });
  assert.equal(calls, 1);
  assert.deepEqual(result, { status: "PAID", eventId: "event-1" });
  assert.equal(row.qrToken, SECRET);
  assert.equal(result && "qrToken" in result, false);
});

test("returns stored fields for the organizer of an unassigned ticket", async () => {
  const result = await readCelePassAdmissionCredential("organizer-1", "ticket-1", async () =>
    stored({ userId: null })
  );
  assert.deepEqual(result, { status: "PAID", eventId: "event-1" });
});

test("returns stored fields for an organization member of an unassigned ticket", async () => {
  const result = await readCelePassAdmissionCredential("member-1", "ticket-1", async () =>
    stored({ userId: null, organizationMemberIds: ["member-1"] })
  );
  assert.deepEqual(result, { status: "PAID", eventId: "event-1" });
});

test("returns stored fields for a buyer who already holds an order", async () => {
  const result = await readCelePassAdmissionCredential("buyer-1", "ticket-1", async () =>
    stored({ userId: "organizer-1", orderUserIds: ["buyer-1"] })
  );
  assert.deepEqual(result, { status: "PAID", eventId: "event-1" });
});

test("does not return another user's assigned ticket", async () => {
  const result = await readCelePassAdmissionCredential("organizer-1", "ticket-1", async () =>
    stored({ userId: "owner-1" })
  );
  assert.equal(result, null);
});

test("does not return a ticket id that does not match the stored row", async () => {
  const result = await readCelePassAdmissionCredential("owner-1", "ticket-1", async () =>
    stored({ id: "ticket-2" })
  );
  assert.equal(result, null);
});

test("returns null when the ticket is missing and does not invent a credential", async () => {
  const result = await readCelePassAdmissionCredential("owner-1", "missing", async () => null);
  assert.equal(result, null);
});

test("does not load a ticket when the user or ticket id is blank", async () => {
  let calls = 0;
  const load = async () => {
    calls += 1;
    return stored();
  };
  assert.equal(await readCelePassAdmissionCredential("  ", "ticket-1", load), null);
  assert.equal(await readCelePassAdmissionCredential("owner-1", "  ", load), null);
  assert.equal(calls, 0);
});
