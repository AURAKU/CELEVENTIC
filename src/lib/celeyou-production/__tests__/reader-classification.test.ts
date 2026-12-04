import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describeReaderStatus, READER_EVIDENCE_LADDER } from "../reader-classification";

describe("reader classification wording", () => {
  it("labels SDK_REQUIRED as unverified, never as permanently unsupported or capable", () => {
    const d = describeReaderStatus("SDK_REQUIRED");
    assert.equal(d.label, "SDK_REQUIRED — NFC capabilities unverified");
    assert.doesNotMatch(d.label, /unsupported/i);
    assert.match(d.detail ?? "", /unverified/i);
    assert.match(d.detail ?? "", /not a permanent verdict/i);
    assert.doesNotMatch(d.detail ?? "", /\b(supports|can write|writes? NDEF)\b/i);
  });

  it("keeps the evidence ladder ordered from OS detection to physical readback", () => {
    assert.equal(READER_EVIDENCE_LADDER[0], "OS detection");
    assert.equal(READER_EVIDENCE_LADDER[READER_EVIDENCE_LADDER.length - 1], "Physical readback");
    assert.equal(READER_EVIDENCE_LADDER.length, 7);
  });

  it("passes unknown statuses through unchanged", () => {
    assert.deepEqual(describeReaderStatus("VERIFIED"), { label: "VERIFIED", detail: null });
  });
});
