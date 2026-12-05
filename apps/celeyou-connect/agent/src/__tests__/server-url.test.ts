import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateServerBaseUrl } from "../server-url";

const prod = { allowInsecureLocalhost: false };
const dev = { allowInsecureLocalhost: true };

describe("server URL policy", () => {
  it("accepts HTTPS and normalises trailing slashes", () => {
    assert.equal(validateServerBaseUrl("https://www.celeventic.com/", prod), "https://www.celeventic.com");
    assert.equal(validateServerBaseUrl("  https://staging.example.com/app/  ", prod), "https://staging.example.com/app");
  });

  it("rejects plain HTTP to any non-loopback host in every mode", () => {
    for (const p of [prod, dev]) {
      assert.throws(() => validateServerBaseUrl("http://www.celeventic.com", p), /HTTPS is required/);
      assert.throws(() => validateServerBaseUrl("http://192.168.1.20:3000", p), /HTTPS is required/);
    }
  });

  it("allows HTTP loopback only in development builds", () => {
    assert.equal(validateServerBaseUrl("http://localhost:3000", dev), "http://localhost:3000");
    assert.equal(validateServerBaseUrl("http://127.0.0.1:3000", dev), "http://127.0.0.1:3000");
    assert.throws(() => validateServerBaseUrl("http://localhost:3000", prod), /only allowed in development/);
    assert.throws(() => validateServerBaseUrl("https://localhost:3000", prod), /only allowed in development/);
  });

  it("rejects non-http schemes, embedded credentials, query strings and garbage", () => {
    assert.throws(() => validateServerBaseUrl("file:///etc/passwd", dev), /only https/);
    assert.throws(() => validateServerBaseUrl("javascript:alert(1)", dev), /INVALID_SERVER_URL/);
    assert.throws(() => validateServerBaseUrl("https://user:pw@www.celeventic.com", prod), /credentials/);
    assert.throws(() => validateServerBaseUrl("https://www.celeventic.com/?a=1", prod), /query/);
    assert.throws(() => validateServerBaseUrl("not a url", prod), /INVALID_SERVER_URL/);
    assert.throws(() => validateServerBaseUrl("", prod), /INVALID_SERVER_URL/);
  });
});
