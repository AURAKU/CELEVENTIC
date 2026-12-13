import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  celeMeConnectBackThreadId,
  formatConnectBackCeleMeBody,
} from "@/lib/celeme/connect-back-intro";

function source(relative: string) {
  return readFileSync(join(process.cwd(), relative), "utf8");
}

describe("CeleMe Connect Back intro", () => {
  it("formats a CeleMe intro without claiming a live guest chat", () => {
    const body = formatConnectBackCeleMeBody({
      visitorName: "Ama Guest",
      visitorEmail: "ama@folio.test",
      visitorPhone: "+233240000000",
      visitorCompany: "Folio Maison",
      visitorTitle: "Director",
      note: "Met at the Accra mixer.",
    });
    assert.match(body, /Connect Back from Ama Guest/);
    assert.match(body, /not in CeleMe yet/);
    assert.match(body, /Email: ama@folio.test/);
    assert.match(body, /Phone: \+233240000000/);
    assert.match(body, /Company: Folio Maison/);
    assert.match(body, /Met at the Accra mixer/);
    assert.doesNotMatch(body, /live chat/);
    const signedIn = formatConnectBackCeleMeBody({
      visitorName: "Ama Guest",
      visitorEmail: "ama@folio.test",
      guestHasAccount: true,
    });
    assert.match(signedIn, /continue the conversation in CeleMe/);
    assert.equal(celeMeConnectBackThreadId("abc123"), "connect-back:abc123");
  });

  it("delivers Connect Back details into CeleMe after the connection is saved", () => {
    const service = source("src/services/celeyou-connect/connect.service.ts");
    const delivery = source("src/services/celeme/connect-back-delivery.service.ts");
    const route = source("src/app/api/digital-business-cards/connect/route.ts");
    const view = source("src/components/digital-business-card/digital-card-public-view.tsx");
    assert.match(service, /deliverConnectBackToCeleMe/);
    assert.match(delivery, /bypassMessagingPolicy: true/);
    assert.match(delivery, /celeMeConnectBackThreadId/);
    assert.match(route, /visitorUserId/);
    assert.match(view, /DigitalCardBrandMark id="celeme"/);
    assert.match(view, /celeyou\.send_in_celeme/);
    assert.match(view, /celeyou\.connect_back_intro/);
    assert.match(view, /type="email"/);
    assert.match(view, /type="tel"/);
  });
});
