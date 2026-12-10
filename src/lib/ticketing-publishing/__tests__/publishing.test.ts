import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TICKET_QR_PREVIEW_PAYLOAD, createTicketSnapshot } from "@/lib/ticketing-studio/model";
import {
  TICKET_QR_PREVIEW_SENTINEL,
  TicketPublishingError,
  assertPreviewCredential,
  personalize,
  publishDesign,
  renderIssuedCredential,
  type EventBinding,
  type HolderRecord,
} from "../index";

const binding: EventBinding = {
  eventId: "evt_accra_night_market",
  eventTitle: "Accra Night Market Live",
  venue: "National Theatre",
  eventDate: "12 Dec 2026",
  publishedAt: "2026-12-10T12:00:00.000Z",
};

const holder: HolderRecord = {
  ticketHolder: "Ama Serwaa",
  entryGate: "B",
  section: "Orchestra",
  row: "C",
  seat: "14",
  ticketClass: "VIP",
};

function withArt(kind: string, format: "portrait" | "landscape" | "compact", art: string, sponsor: string) {
  const snapshot = createTicketSnapshot(kind, format);
  snapshot.schema.blocks = snapshot.schema.blocks.map((block) => {
    if (block.key === "artwork") return { ...block, content: art };
    if (block.key === "sponsor") return { ...block, content: sponsor };
    return block;
  });
  return snapshot;
}

describe("ticket publishing", () => {
  it("publishes a starter snapshot as an immutable version 1 face", () => {
    for (const format of ["portrait", "landscape", "compact"] as const) {
      const snapshot = createTicketSnapshot("concert", format);
      const face = publishDesign(snapshot, binding);
      assert.equal(face.kind, "published-ticket-face");
      assert.equal(face.designKind, "ticket-design-v1");
      assert.equal(face.productType, "TICKET_DESIGN");
      assert.equal(face.version, 1);
      assert.equal(face.payments, "not-in-this-phase");
      assert.equal(face.publishedAt, binding.publishedAt);
      assert.equal(face.format, format);
      assert.equal(face.templateKind, "concert");
      assert.equal(face.eventBinding.eventTitle, binding.eventTitle);
      assert.equal(face.snapshot.schema.productType, "TICKET_DESIGN");
      assert.equal(face.snapshot.schema.style, "ticket-studio");
      assert.equal(Object.isFrozen(face), true);
      assert.equal(Object.isFrozen(face.snapshot), true);
      assert.equal(Object.isFrozen(face.snapshot.schema.blocks[0]), true);
      const originalX = snapshot.schema.blocks[0]?.x;
      snapshot.schema.blocks[0]!.x = -999;
      assert.equal(face.snapshot.schema.blocks[0]?.x, originalX);
      assert.equal(JSON.stringify(face).includes("\"price\""), false);
    }
  });

  it("publishes a premium snapshot and keeps artwork and sponsor on the design", () => {
    const art = "/uploads/synthetic-art.jpg";
    const sponsor = "/uploads/synthetic-sponsor.jpg";
    const snapshot = withArt("elite-noir-crest", "landscape", art, sponsor);
    assert.equal(snapshot.schema.template_id, "elite-noir-crest");
    assert.equal(snapshot.schema.productType, "TICKET_DESIGN");
    const face = publishDesign(snapshot, binding);
    assert.equal(face.version, 1);
    assert.equal(face.payments, "not-in-this-phase");
    assert.equal(face.artwork[0]?.content, art);
    assert.equal(face.sponsor[0]?.content, sponsor);
    assert.equal(face.snapshot.schema.blocks.find((block) => block.key === "artwork")?.content, art);
    assert.equal(face.snapshot.schema.blocks.find((block) => block.key === "sponsor")?.content, sponsor);
    const map = personalize(face, { ...holder, text: { note: "Enjoy the show", artwork: "/evil.png", sponsor: "/evil.png" } });
    assert.equal(map["{{ticket_holder}}"], holder.ticketHolder);
    assert.equal(face.artwork[0]?.content, art);
    assert.equal(face.sponsor[0]?.content, sponsor);
    assert.equal(Object.hasOwn(map, "artwork"), false);
    assert.equal(Object.hasOwn(map, "sponsor"), false);
  });

  it("publishes decorative motion when the QR itself stays static", () => {
    const snapshot = createTicketSnapshot("live-neon-pulse", "portrait");
    assert.equal(snapshot.schema.blocks.some((block) => block.motion === "glow" && block.type !== "qr"), true);
    const face = publishDesign(snapshot, binding);
    assert.equal(face.templateKind, "live-neon-pulse");
    assert.equal(face.snapshot.schema.blocks.find((block) => block.type === "qr")?.motion, undefined);
  });

  it("rejects payment, ownership, inventory, and admission keys", () => {
    const keys = ["price", "ticketOrderId", "admissionToken", "ledgerId", "paymentId", "ownerId", "inventory", "inventoryState", "inventoryId"];
    const snapshot = createTicketSnapshot("cinema", "landscape");
    for (const key of keys) {
      assert.throws(
        () => publishDesign({ ...snapshot, [key]: key === "price" ? 80 : "secret" } as typeof snapshot, binding),
        (error: unknown) => error instanceof TicketPublishingError && /pricing, ownership, inventory, or admission/.test((error as Error).message)
      );
      assert.throws(
        () => publishDesign({ ...snapshot, schema: { ...snapshot.schema, [key]: "secret" } } as typeof snapshot, binding),
        TicketPublishingError
      );
    }
    assert.throws(
      () => publishDesign(snapshot, { ...binding, paymentId: "pay_123" } as EventBinding),
      TicketPublishingError
    );
    assert.throws(
      () => publishDesign(snapshot, { ...binding, inventoryState: "ON_SALE" } as EventBinding),
      TicketPublishingError
    );
    const face = publishDesign(snapshot, binding);
    assert.throws(
      () => personalize(face, { ...holder, admissionToken: "admit-secret" } as HolderRecord),
      TicketPublishingError
    );
  });

  it("rejects a missing QR and an animated QR", () => {
    const snapshot = createTicketSnapshot("festival", "compact");
    const missing = {
      ...snapshot,
      schema: { ...snapshot.schema, blocks: snapshot.schema.blocks.filter((block) => block.type !== "qr") },
    };
    assert.throws(() => publishDesign(missing, binding), /missing the preview QR/);

    const animated = {
      ...snapshot,
      schema: {
        ...snapshot.schema,
        blocks: snapshot.schema.blocks.map((block) => (block.type === "qr" ? { ...block, motion: "glow" as const } : block)),
      },
    };
    assert.throws(() => publishDesign(animated, binding), /animated QR/);

    const gif = {
      ...snapshot,
      schema: {
        ...snapshot.schema,
        blocks: snapshot.schema.blocks.map((block) => (block.type === "qr" ? { ...block, content: "https://cdn.example/code.gif" } : block)),
      },
    };
    assert.throws(() => publishDesign(gif, binding), /animated QR/);
  });

  it("rejects a snapshot that overwrites a locked placeholder", () => {
    const snapshot = createTicketSnapshot("theatre", "portrait");
    const forged = {
      ...snapshot,
      schema: {
        ...snapshot.schema,
        blocks: snapshot.schema.blocks.map((block) => (block.key === "holder" ? { ...block, content: "Forged Name" } : block)),
      },
    };
    assert.throws(() => publishDesign(forged, binding), /keep their placeholders/);
    const unlocked = {
      ...snapshot,
      schema: {
        ...snapshot.schema,
        blocks: snapshot.schema.blocks.map((block) => (block.key === "seat" ? { ...block, locked: false } : block)),
      },
    };
    assert.throws(() => publishDesign(unlocked, binding), /must stay locked/);
  });

  it("fills the locked variable map from the event binding and holder record", () => {
    const face = publishDesign(createTicketSnapshot("conference", "portrait"), binding);
    const map = personalize(face, holder);
    assert.deepEqual(map, {
      "{{event_title}}": "Accra Night Market Live",
      "{{ticket_holder}}": "Ama Serwaa",
      "{{venue}}": "National Theatre",
      "{{event_date}}": "12 Dec 2026",
      "{{entry_gate}}": "B",
      "{{section}}": "Orchestra",
      "{{row}}": "C",
      "{{seat}}": "14",
      "{{ticket_class}}": "VIP",
      "{{qr_credential}}": TICKET_QR_PREVIEW_SENTINEL,
    });
    assert.equal(TICKET_QR_PREVIEW_SENTINEL, TICKET_QR_PREVIEW_PAYLOAD);
    assert.equal(Object.isFrozen(map), true);
    const generalAdmission = personalize(face, { ...holder, entryGate: "", section: "", row: "", seat: "" });
    assert.equal(generalAdmission["{{seat}}"], "");
    assert.equal(generalAdmission["{{ticket_class}}"], "VIP");
  });

  it("rejects holder text that tries to override locked fields", () => {
    const face = publishDesign(withArt("cinema-premiere-marquee", "portrait", "/art.png", "/sponsor.png"), binding);
    const attempts = [
      { "{{seat}}": "Z9" },
      { seat: "Z9" },
      { "{{event_title}}": "Forged Festival" },
      { venue: "Other Hall" },
      { event_date: "1 Jan 1999" },
      { "{{ticket_holder}}": "Someone Else" },
      { gate: "Z" },
      { ticket_class: "STAFF" },
      { "{{qr_credential}}": "live-admission-secret" },
      { note: "Your seat is {{seat}}" },
    ];
    for (const text of attempts) {
      assert.throws(
        () => personalize(face, { ...holder, text: text as unknown as Record<string, string> }),
        /cannot override locked ticket fields/
      );
    }
    assert.throws(
      () => personalize(face, { ...holder, eventTitle: "Forged Festival" } as HolderRecord),
      /cannot override locked ticket fields/
    );
    assert.equal(face.eventBinding.eventTitle, binding.eventTitle);
    assert.equal(face.snapshot.schema.blocks.find((block) => block.key === "artwork")?.content, "/art.png");
    assert.equal(face.snapshot.schema.blocks.find((block) => block.key === "sponsor")?.content, "/sponsor.png");
    assert.equal(face.snapshot.schema.blocks.find((block) => block.key === "holder")?.content?.includes("{{ticket_holder}}"), true);
  });

  it("keeps the preview QR sentinel and rejects any other credential", () => {
    const face = publishDesign(createTicketSnapshot("vip", "compact"), binding);
    assert.equal(personalize(face, holder)["{{qr_credential}}"], "celeventic-ticket-design-preview");
    assert.equal(
      personalize(face, { ...holder, qrCredential: "celeventic-ticket-design-preview" })["{{qr_credential}}"],
      "celeventic-ticket-design-preview"
    );
    const rejected = [
      "synthetic-preview-credential",
      "celeventic-ticket-design-preview-extra",
      " https://celeventic.com/verify/celeventic-ticket-design-preview ",
      "  celeventic-ticket-design-preview  ",
      "",
      "admit_live_secret",
    ];
    for (const qrCredential of rejected) {
      assert.throws(
        () => personalize(face, { ...holder, qrCredential }),
        /design preview sentinel/
      );
    }
  });

  it("keeps the first revision frozen when the design is published again", () => {
    const snapshot = withArt("elite-noir-crest", "landscape", "/uploads/revision-one.png", "/uploads/sponsor-one.png");
    const first = publishDesign(snapshot, binding);
    snapshot.schema.blocks = snapshot.schema.blocks.map((block) => {
      if (block.key === "artwork") return { ...block, content: "/uploads/revision-two.png" };
      if (block.key === "sponsor") return { ...block, content: "/uploads/sponsor-two.png" };
      return block;
    });
    const second = publishDesign(snapshot, { ...binding, publishedAt: "2026-12-10T13:00:00.000Z" });
    assert.equal(first.version, 1);
    assert.equal(second.version, 1);
    assert.equal(first.payments, "not-in-this-phase");
    assert.equal(second.payments, "not-in-this-phase");
    assert.notEqual(first.publishedAt, second.publishedAt);
    assert.equal(first.artwork[0]?.content, "/uploads/revision-one.png");
    assert.equal(first.sponsor[0]?.content, "/uploads/sponsor-one.png");
    assert.equal(second.artwork[0]?.content, "/uploads/revision-two.png");
    assert.equal(first.snapshot.schema.blocks.find((block) => block.key === "artwork")?.content, "/uploads/revision-one.png");
    const frozenX = first.snapshot.schema.blocks[0]?.x;
    snapshot.schema.blocks[0]!.x = (frozenX ?? 0) - 50;
    assert.equal(first.snapshot.schema.blocks[0]?.x, frozenX);
    assert.equal(second.snapshot.schema.blocks.find((block) => block.key === "artwork")?.content, "/uploads/revision-two.png");
  });

  it("keeps the preview sentinel while an issued render uses a server credential", () => {
    const face = publishDesign(createTicketSnapshot("vip", "compact"), binding);
    const serverCredential = "ServerIssuedCredential01";
    assert.equal(personalize(face, holder)["{{qr_credential}}"], TICKET_QR_PREVIEW_SENTINEL);
    assert.doesNotThrow(() => assertPreviewCredential(TICKET_QR_PREVIEW_SENTINEL));
    assert.throws(() => assertPreviewCredential(serverCredential), /design preview sentinel/);
    assert.throws(
      () => personalize(face, { ...holder, qrCredential: serverCredential }),
      /design preview sentinel/
    );
    const before = JSON.stringify(face);
    const issued = renderIssuedCredential(face, holder, serverCredential);
    assert.equal(issued["{{qr_credential}}"], serverCredential);
    assert.equal(issued["{{ticket_holder}}"], holder.ticketHolder);
    assert.equal(issued["{{event_title}}"], binding.eventTitle);
    assert.equal(JSON.stringify(face), before);
    assert.equal(personalize(face, holder)["{{qr_credential}}"], TICKET_QR_PREVIEW_SENTINEL);
    assert.equal(JSON.stringify(face).includes(serverCredential), false);
    assert.throws(() => renderIssuedCredential(face, holder, TICKET_QR_PREVIEW_SENTINEL), /issued by the server/);
    assert.throws(() => renderIssuedCredential(face, holder, `${TICKET_QR_PREVIEW_SENTINEL}extra`), /issued by the server/);
    assert.throws(
      () => renderIssuedCredential(face, { ...holder, qrCredential: serverCredential }, serverCredential),
      /design preview sentinel/
    );
  });
});
