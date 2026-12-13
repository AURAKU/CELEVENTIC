import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { localCallbackBase, localRedirectBase, sameOriginCallback } from "../local-callback-origin";

describe("local development auth callback origin", () => {
  it("keeps an SSH-forwarded loopback port in development", () => {
    assert.equal(
      localCallbackBase({
        baseUrl: "http://127.0.0.1:3002",
        host: "127.0.0.1:3025",
        protocol: "http",
        nodeEnv: "development",
      }),
      "http://127.0.0.1:3025"
    );
  });

  it("does not replace the configured origin in production", () => {
    assert.equal(
      localCallbackBase({
        baseUrl: "https://www.celeventic.com",
        host: "127.0.0.1:3025",
        protocol: "http",
        nodeEnv: "production",
      }),
      "https://www.celeventic.com"
    );
  });

  it("does not trust a non-local host header", () => {
    assert.equal(
      localCallbackBase({
        baseUrl: "http://127.0.0.1:3002",
        host: "evil.example",
        protocol: "https",
        nodeEnv: "development",
      }),
      "http://127.0.0.1:3002"
    );
  });

  it("keeps a 127.0.0.1 session on that host when Next rewrites the URL to localhost", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "http://localhost:3107",
        host: "127.0.0.1:3107",
        forwardedHost: "127.0.0.1:3107",
        forwardedProto: "http",
        nodeEnv: "development",
      }),
      "http://127.0.0.1:3107"
    );
  });

  it("does not follow a spoofed loopback host in production", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "https://www.celeventic.com",
        host: "127.0.0.1:3107",
        forwardedHost: null,
        forwardedProto: "http",
        nodeEnv: "production",
      }),
      "https://www.celeventic.com"
    );
  });

  it("allows a relative path and rejects a foreign origin", () => {
    assert.equal(
      sameOriginCallback("/vendor/onboarding", "http://127.0.0.1:3025"),
      "http://127.0.0.1:3025/vendor/onboarding"
    );
    assert.equal(
      sameOriginCallback("https://evil.example/vendor/onboarding", "http://127.0.0.1:3025"),
      "http://127.0.0.1:3025"
    );
  });
});
