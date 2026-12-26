import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCeleYouCardShareBody, isCeleYouCardShareBody } from "../celeyou-card-share";

describe("CeleYou card share body", () => {
  it("marks a CeleYou URL and refuses government-id or payment meaning", () => {
    const body = buildCeleYouCardShareBody({
      displayName: "Ada",
      url: "https://www.celeventic.com/c/ada",
    });
    assert.equal(isCeleYouCardShareBody(body), true);
    assert.match(body, /Ada/);
    assert.match(body, /celeventic\.com\/c\/ada/);
    assert.match(body, /not a government identity credential/i);
    assert.match(body, /does not authorize a payment/i);
    assert.equal(isCeleYouCardShareBody("hello"), false);
  });
});
