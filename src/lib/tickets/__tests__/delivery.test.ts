import test from "node:test";
import assert from "node:assert/strict";
import {
  createTicketDeliveryStore,
  deliverTicketMessage,
  recoverFailedTicketDelivery,
  ticketShareText,
  TICKET_DELIVERY_CHANNELS,
} from "../delivery";

const input = {
  orderId: "order-1",
  eventTitle: "Harbour Lights",
  holderName: "Ama Boateng",
  channel: "email" as const,
  destination: "ama@example.com",
  retrievalKey: "secret-retrieval-key",
  appOrigin: "https://www.celeventic.com",
};

test("a repeated send does not call the provider again", () => {
  const store = createTicketDeliveryStore();
  let calls = 0;
  const first = deliverTicketMessage(store, input, () => {
    calls += 1;
    return "ok";
  });
  const second = deliverTicketMessage(store, input, () => {
    calls += 1;
    return "ok";
  });
  assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true);
  assert.equal(calls, 1);
  assert.equal(store.outbox.length, 1);
  assert.equal(store.records.get("order-1:email")?.logText.includes("secret-retrieval-key"), false);
  assert.match(store.outbox[0]!.body, /secret-retrieval-key/);
});

test("a failed delivery stays recoverable and stops after three attempts", () => {
  const store = createTicketDeliveryStore();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    deliverTicketMessage(store, { ...input, channel: "sms" }, () => "fail");
  }
  const stuck = store.records.get("order-1:sms");
  assert.equal(stuck?.status, "failed");
  assert.equal(stuck?.attempts, 3);
  assert.equal(store.outbox.length, 0);
  assert.equal(recoverFailedTicketDelivery(store, "order-1", "sms"), true);
  const recovered = deliverTicketMessage(store, { ...input, channel: "sms" }, () => "ok");
  assert.equal(recovered.record.status, "sent");
  assert.equal(recovered.record.attempts, 1);
});

test("a shared ticket names the serial and leaves out the retrieval key", () => {
  const text = ticketShareText({
    eventTitle: "Harbour Lights",
    serial: "CV-AB12-CD34",
    holderName: "Ama Boateng",
  });
  assert.match(text, /CV-AB12-CD34/);
  assert.equal(text.includes("key="), false);
  assert.equal(text.includes("secret"), false);
});

test("every channel can be addressed without putting a QR token in the log", () => {
  const store = createTicketDeliveryStore();
  for (const channel of TICKET_DELIVERY_CHANNELS) {
    const result = deliverTicketMessage(store, { ...input, channel });
    assert.equal(result.record.status, "sent");
    assert.equal(result.record.logText.includes("qr"), false);
  }
  assert.equal(store.outbox.length, TICKET_DELIVERY_CHANNELS.length);
});
