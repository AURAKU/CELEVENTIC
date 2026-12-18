import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { localRedirectBase } from "../local-callback-origin";
import { safeNextPath } from "../safe-next-path";

describe("Release A canonical HTTPS redirect origin", () => {
  it("maps nginx loopback bind origin to www when forwarded host is canonical https", () => {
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

  it("does not follow a spoofed loopback host against a public next origin", () => {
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

  it("rejects open-redirect callback targets", () => {
    assert.equal(safeNextPath("https://evil.example/dashboard"), "/dashboard");
    assert.equal(safeNextPath("//evil.example"), null);
    assert.equal(safeNextPath("/auth/login"), null);
  });
});
