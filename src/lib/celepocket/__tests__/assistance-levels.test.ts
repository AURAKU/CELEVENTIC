import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assistanceAllowsContextDock,
  assistanceAllowsProactive,
  CELEPOCKET_ASSISTANCE_DEFAULT,
  parseAssistanceLevel,
} from "../assistance-levels";

describe("CelePocket assistance levels", () => {
  it("defaults to contextual help and never treats unknown values as automation", () => {
    assert.equal(parseAssistanceLevel(undefined), CELEPOCKET_ASSISTANCE_DEFAULT);
    assert.equal(parseAssistanceLevel("approved_automation"), "approved_automation");
    assert.equal(parseAssistanceLevel("silent_spend"), "contextual");
    assert.equal(assistanceAllowsContextDock("on_demand"), false);
    assert.equal(assistanceAllowsContextDock("contextual"), true);
    assert.equal(assistanceAllowsProactive("contextual"), false);
    assert.equal(assistanceAllowsProactive("proactive"), true);
  });
});
