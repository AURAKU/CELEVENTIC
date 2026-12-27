import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  companionArrivalWhen,
  isEditorialReceptionCompanion,
  pickCompanionWelcomeName,
  resolveCompanionWelcomeName,
} from "@/lib/admission/companion-arrival";

describe("companion welcome name", () => {
  it("keeps the full guest display name, including a typed honorific", () => {
    assert.equal(resolveCompanionWelcomeName("Mr Kwame Mensah"), "Mr Kwame Mensah");
    assert.equal(resolveCompanionWelcomeName("Ama Boateng"), "Ama Boateng");
  });

  it("never returns a stranded honorific", () => {
    assert.equal(resolveCompanionWelcomeName("Mr"), null);
    assert.equal(resolveCompanionWelcomeName("Mrs."), null);
    assert.equal(resolveCompanionWelcomeName("  Ms  "), null);
  });

  it("does not greet the couple as if they were the guest", () => {
    assert.equal(
      resolveCompanionWelcomeName("Edwin & Lordina", "Edwin & Lordina"),
      null
    );
  });

  it("walks fallbacks until a real guest name appears", () => {
    assert.equal(
      pickCompanionWelcomeName(["Mr", "Edwin & Lordina", "Nana Ama Serwaa"], "Edwin & Lordina"),
      "Nana Ama Serwaa"
    );
  });
});

describe("companion arrival when", () => {
  it("uses the labelled reception time instead of the event start", () => {
    const arrival = companionArrivalWhen({
      receptionItem: {
        id: "reception",
        time: "SAT 26 DEC · 3:00 PM",
        title: "Reception",
        description: "Combos & Casa, East Legon Hills",
      },
      startDate: "2026-12-24T09:00:00.000Z",
      locale: "en",
      atLabel: (date, time) => `${date} at ${time}`,
    });
    assert.equal(arrival.label, "SAT 26 DEC · 3:00 PM");
    assert.doesNotMatch(arrival.label, /Thursday|24 December|9:00/i);
  });

  it("falls back to the event clock when no reception row exists", () => {
    const arrival = companionArrivalWhen({
      receptionItem: null,
      startDate: "2026-12-24T09:00:00.000Z",
      locale: "en",
      atLabel: (date, time) => `${date} at ${time}`,
    });
    assert.match(arrival.label, /24/i);
    assert.match(arrival.label, /December/i);
  });

  it("scopes editorial reception chrome to Forever Afaris with a reception row", () => {
    assert.equal(
      isEditorialReceptionCompanion("forever-afaris-wedding", {
        id: "reception",
        time: "SAT 26 DEC · 3:00 PM",
        title: "Reception",
      }),
      true
    );
    assert.equal(isEditorialReceptionCompanion("classic-gold", {
      id: "reception",
      time: "SAT 26 DEC · 3:00 PM",
      title: "Reception",
    }), false);
    assert.equal(isEditorialReceptionCompanion("forever-afaris-wedding", null), false);
  });
});
