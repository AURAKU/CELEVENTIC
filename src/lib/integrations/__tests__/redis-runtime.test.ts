import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redisUrlFromCredentials } from "../redis-runtime";

describe("redisUrlFromCredentials", () => {
  it("returns null when Admin Redis is disabled", () => {
    assert.equal(
      redisUrlFromCredentials({ enabled: false, secret: "redis://stored.example:6379" }),
      null
    );
  });

  it("returns the stored URL when Redis is enabled", () => {
    assert.equal(
      redisUrlFromCredentials({ enabled: true, secret: " redis://stored.example:6379 " }),
      "redis://stored.example:6379"
    );
  });

  it("returns null when enabled without a URL", () => {
    assert.equal(redisUrlFromCredentials({ enabled: true, secret: null }), null);
  });
});
