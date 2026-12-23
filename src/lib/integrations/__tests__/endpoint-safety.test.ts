import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseOutboundUrl } from "../endpoint-safety";

describe("parseOutboundUrl", () => {
  it("accepts a public https endpoint", () => {
    const url = parseOutboundUrl("https://api.example.com/health");
    assert.equal(url.hostname, "api.example.com");
  });

  it("rejects localhost, credentials, and private IPs", () => {
    assert.throws(() => parseOutboundUrl("https://localhost/admin"));
    assert.throws(() => parseOutboundUrl("https://user:pass@api.example.com"));
    assert.throws(() => parseOutboundUrl("http://127.0.0.1/latest/meta-data"));
    assert.throws(() => parseOutboundUrl("https://169.254.169.254/latest"));
    assert.throws(() => parseOutboundUrl("https://192.168.0.10/internal"));
    assert.throws(() => parseOutboundUrl("file:///etc/passwd"));
  });
});
