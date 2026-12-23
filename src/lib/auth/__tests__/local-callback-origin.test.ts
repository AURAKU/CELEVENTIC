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

  it("honors SSH-forwarded localhost:3030 when production-mode base is local :3000", () => {
    assert.equal(
      localCallbackBase({
        baseUrl: "http://localhost:3000",
        host: "localhost:3030",
        protocol: "http",
        nodeEnv: "production",
      }),
      "http://localhost:3030"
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

  it("maps nginx→127.0.0.1 bind origin to www when forwarded host is canonical https", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "https://localhost:3001",
        host: "127.0.0.1:3001",
        forwardedHost: "www.celeventic.com",
        forwardedProto: "https",
        nodeEnv: "production",
      }),
      "https://www.celeventic.com"
    );
  });

  it("does not trust a non-canonical forwarded host when next origin is loopback", () => {
    // Spoofed X-Forwarded-Host is ignored; the real local Host wins for lab preview.
    assert.equal(
      localRedirectBase({
        nextOrigin: "https://localhost:3001",
        host: "127.0.0.1:3001",
        forwardedHost: "evil.example",
        forwardedProto: "https",
        nodeEnv: "production",
      }),
      "https://127.0.0.1:3001"
    );
  });

  it("keeps loopback production smoke origin when no public forwarded host is present", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "http://localhost:3000",
        host: "127.0.0.1:3000",
        forwardedHost: null,
        forwardedProto: null,
        nodeEnv: "production",
      }),
      "http://127.0.0.1:3000"
    );
  });

  it("maps loopback next origin to configured tailnet preview host", () => {
    const prevUrl = process.env.NEXT_PUBLIC_APP_URL;
  const prevEnv = process.env.CELEVENTIC_APP_ENV;
  process.env.CELEVENTIC_APP_ENV = "preview";
  process.env.NEXT_PUBLIC_APP_URL = "https://celeventic-dev-01.tailb4e137.ts.net:8443";
  try {
    assert.equal(
      localRedirectBase({
        nextOrigin: "http://localhost:3000",
        host: "celeventic-dev-01.tailb4e137.ts.net:8443",
        forwardedHost: "celeventic-dev-01.tailb4e137.ts.net:8443",
        forwardedProto: "https",
        nodeEnv: "production",
      }),
      "https://celeventic-dev-01.tailb4e137.ts.net:8443"
    );
    assert.equal(
      localRedirectBase({
        nextOrigin: "http://localhost:3000",
        host: "evil.ts.net:8443",
        forwardedHost: "evil.ts.net:8443",
        forwardedProto: "https",
        nodeEnv: "production",
      }),
      "http://localhost:3000"
    );
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prevUrl;
    if (prevEnv === undefined) delete process.env.CELEVENTIC_APP_ENV;
    else process.env.CELEVENTIC_APP_ENV = prevEnv;
  }
  });

  it("maps production-mode lab preview to SSH-forwarded localhost:3030", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "http://localhost:3000",
        host: "localhost:3030",
        forwardedHost: null,
        forwardedProto: "http",
        nodeEnv: "production",
      }),
      "http://localhost:3030"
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
