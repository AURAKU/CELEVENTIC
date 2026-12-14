import test from "node:test";
import assert from "node:assert/strict";
import { TICKET_QR_PREVIEW_PAYLOAD } from "@/lib/ticketing-studio/model";
import {
  applyScanAccess,
  classifyCeleventicQr,
  type ScanGrants,
} from "@/lib/scan/classify-celeventic-qr";

function grants(partial: Partial<ScanGrants> = {}): ScanGrants {
  return {
    allowAdmin: false,
    allowEvent: false,
    allowGate: false,
    eventIsPublic: null,
    organizerHref: null,
    gateHref: null,
    ...partial,
  };
}

test("payload shapes map to the Celeventic kind they were issued as", () => {
  const invite = applyScanAccess(
    classifyCeleventicQr("https://www.celeventic.com/invite/wedding-2026?guest=guest_token_1")
  );
  assert.equal(invite.outcome, "open");
  assert.equal(invite.kind, "invitation");
  assert.equal(invite.label, "Invitation");
  assert.equal(invite.href, "/invite/wedding-2026?guest=guest_token_1");
  assert.equal(invite.href?.includes("/dashboard"), false);

  const profile = applyScanAccess(classifyCeleventicQr("cele://v1/profile/kwame-mensah"));
  assert.equal(profile.kind, "celeyou_profile");
  assert.equal(profile.href, "/u/kwame-mensah");

  const card = applyScanAccess(classifyCeleventicQr("https://www.celeventic.com/c/card_public_token"));
  assert.equal(card.kind, "celeyou_card");
  assert.equal(card.href, "/c/card_public_token");

  const nfc = applyScanAccess(classifyCeleventicQr("cele://v1/recovery/device_token_1"));
  assert.equal(nfc.kind, "celeyou_nfc");
  assert.equal(nfc.href, "/n/device_token_1");

  const event = applyScanAccess(
    classifyCeleventicQr("http://127.0.0.1:3000/events/summer-gala"),
    grants({ eventIsPublic: true })
  );
  assert.equal(event.kind, "event");
  assert.equal(event.href, "/events/summer-gala");

  const book = applyScanAccess(classifyCeleventicQr("https://www.celeventic.com/memorybook/album_2026"));
  assert.equal(book.kind, "memorybook");
  assert.equal(book.href, "/memorybook/album_2026");

  const gift = applyScanAccess(classifyCeleventicQr("https://celeventic.com/gift/gift_token_1"));
  assert.equal(gift.kind, "gift");
  assert.equal(gift.href, "/gift/gift_token_1");

  const pass = applyScanAccess(
    classifyCeleventicQr(
      "https://www.celeventic.com/admission/cvp1.abcdefghijklmnopqrstuv.abcdefghijklmnopqrstuv"
    )
  );
  assert.equal(pass.kind, "guest_pass");
  assert.equal(pass.href, "/admission/cvp1.abcdefghijklmnopqrstuv.abcdefghijklmnopqrstuv");
  assert.equal(pass.href?.startsWith("/dashboard"), false);
});

test("a payment code does not open a wallet or carry the recipient id", () => {
  const raw = "cele://v1/pay-receive/user_secret_99";
  const decision = applyScanAccess(classifyCeleventicQr(raw));
  assert.equal(decision.kind, "payment");
  assert.equal(decision.outcome, "open");
  assert.equal(decision.href, "/dashboard/celepay");
  assert.equal(JSON.stringify(decision).includes("user_secret_99"), false);
  assert.equal(decision.href?.includes("wallet"), false);

  const wallet = applyScanAccess(classifyCeleventicQr("https://www.celeventic.com/card/someone/wallet"));
  assert.equal(wallet.outcome, "denied");
  assert.equal(wallet.href, null);
  assert.equal(JSON.stringify(wallet).includes("someone"), false);
});

test("a private or unauthorized code does not return a privileged href", () => {
  const raw = "https://www.celeventic.com/dashboard/events/evt_private_8841";
  const denied = applyScanAccess(classifyCeleventicQr(raw));
  assert.equal(denied.outcome, "denied");
  assert.equal(denied.href, null);
  assert.equal(JSON.stringify(denied).includes("evt_private_8841"), false);
  assert.equal(JSON.stringify(denied).includes("/dashboard"), false);
  assert.equal(JSON.stringify(denied).includes("/admin"), false);

  const closedEvent = applyScanAccess(
    classifyCeleventicQr("https://www.celeventic.com/events/private-gala"),
    grants({ eventIsPublic: false })
  );
  assert.equal(closedEvent.href, null);
  assert.equal(JSON.stringify(closedEvent).includes("private-gala"), false);

  const door = applyScanAccess(classifyCeleventicQr("cele://v1/ticket/check-in-42"));
  assert.equal(door.href, "/qr/check-in-42");
  assert.equal(door.href?.includes("/dashboard"), false);

  const staff = applyScanAccess(
    classifyCeleventicQr("cele://v1/ticket/check-in-42"),
    grants({ allowGate: true, gateHref: "/dashboard/qr-admission?eventId=evt_1&token=check-in-42" })
  );
  assert.equal(staff.href, "/qr/check-in-42");
  assert.equal(staff.href?.includes("/dashboard"), false);

  const authorizedDoor = applyScanAccess(
    classifyCeleventicQr("cele://v1/ticket/check-in-42"),
    grants({ allowGate: true, gateHref: "/dashboard/qr-admission?eventId=evt_1" })
  );
  assert.equal(authorizedDoor.href, "/dashboard/qr-admission?eventId=evt_1");
  assert.equal(authorizedDoor.href?.includes("check-in-42"), false);

  const admin = applyScanAccess(classifyCeleventicQr("https://www.celeventic.com/admin/events"));
  assert.equal(admin.href, null);

  const stranger = applyScanAccess(classifyCeleventicQr("https://evil.example/invite/wedding-2026"));
  assert.equal(stranger.outcome, "refused");
  assert.equal(stranger.href, null);

  const script = applyScanAccess(classifyCeleventicQr("javascript:alert(1)"));
  assert.equal(script.href, null);

  const preview = applyScanAccess(classifyCeleventicQr(TICKET_QR_PREVIEW_PAYLOAD));
  assert.equal(preview.href, null);
  assert.match(preview.message, /preview/i);

  const keypad = applyScanAccess(classifyCeleventicQr("4821"));
  assert.equal(keypad.href, null);
  assert.match(keypad.message, /staff/i);
});
