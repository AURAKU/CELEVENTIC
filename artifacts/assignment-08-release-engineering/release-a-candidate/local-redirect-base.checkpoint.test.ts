import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { localRedirectBase } from "/home/celeadmin/apps/celeventic-release-a-998b841/src/lib/auth/local-callback-origin.ts";

describe("Release A checkpoint localRedirectBase", () => {
  it("maps nginx→127.0.0.1 bind origin to canonical https www", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "https://localhost:3001",
        host: "www.celeventic.com",
        forwardedHost: "www.celeventic.com",
        forwardedProto: "https",
        nodeEnv: "production",
      }),
      "https://www.celeventic.com"
    );
  });

  it("maps loopback next origin even when Host is rewritten to localhost", () => {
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

  it("does not follow a spoofed loopback host when next origin is already public", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "https://www.celeventic.com",
        host: "127.0.0.1:3001",
        forwardedHost: null,
        forwardedProto: "http",
        nodeEnv: "production",
      }),
      "https://www.celeventic.com"
    );
  });

  it("does not trust a non-canonical forwarded host when next origin is loopback", () => {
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

  it("keeps loopback smoke origin when no public forwarded host is present", () => {
    assert.equal(
      localRedirectBase({
        nextOrigin: "http://localhost:3001",
        host: "127.0.0.1:3001",
        forwardedHost: null,
        forwardedProto: null,
        nodeEnv: "production",
      }),
      "http://127.0.0.1:3001"
    );
  });

  it("does not emit localhost after canonical nginx headers", () => {
    const base = localRedirectBase({
      nextOrigin: "https://localhost:3001",
      host: "www.celeventic.com",
      forwardedHost: "www.celeventic.com",
      forwardedProto: "https",
      nodeEnv: "production",
    });
    const login = new URL("/auth/login", base);
    login.searchParams.set("callbackUrl", "/dashboard");
    assert.equal(login.origin, "https://www.celeventic.com");
    assert.equal(login.pathname, "/auth/login");
    assert.equal(login.searchParams.get("callbackUrl"), "/dashboard");
    assert.equal(login.href.includes("localhost"), false);
  });
});
