import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_CELEME_VOICE_CONFIG,
  parseCeleMeVoiceConfig,
  validateCeleMeVoiceUpload,
} from "@/lib/celeme/voice-config";
import { getCeleMeCallingRegistry } from "@/lib/celeme/call-capability";

describe("CeleMe voice configuration", () => {
  it("fails closed when stored configuration is invalid", () => {
    const parsed = parseCeleMeVoiceConfig({ enabled: "yes", maxDurationSeconds: -4 });
    assert.equal(parsed.enabled, false);
    assert.equal(parsed.maxDurationSeconds, DEFAULT_CELEME_VOICE_CONFIG.maxDurationSeconds);
    assert.equal(parsed.transcriptionEnabled, false);
    assert.equal(parsed.translationEnabled, false);
    assert.equal(parseCeleMeVoiceConfig(null).enabled, DEFAULT_CELEME_VOICE_CONFIG.enabled);
  });

  it("rejects voice uploads that exceed duration, size, or availability", () => {
    const config = { ...DEFAULT_CELEME_VOICE_CONFIG, maxDurationSeconds: 30, maxBytes: 50_000 };
    assert.equal(
      validateCeleMeVoiceUpload({
        config,
        mimeType: "audio/webm",
        sizeBytes: 1200,
        durationSeconds: 12,
        purpose: "voice",
      }).ok,
      false
    );
    assert.equal(
      validateCeleMeVoiceUpload({
        config,
        mimeType: "audio/webm",
        sizeBytes: 1200,
        durationSeconds: 12,
        measuredDurationSeconds: 12,
        purpose: "voice",
      }).ok,
      true
    );
    assert.equal(
      validateCeleMeVoiceUpload({
        config: { ...config, enabled: false },
        mimeType: "audio/webm",
        sizeBytes: 1200,
        durationSeconds: 12,
        purpose: "voice",
      }).ok,
      false
    );
    assert.equal(
      validateCeleMeVoiceUpload({
        config,
        mimeType: "audio/webm",
        sizeBytes: 1200,
        durationSeconds: 12,
        measuredDurationSeconds: 90,
        purpose: "voice",
      }).ok,
      false
    );
    assert.equal(
      validateCeleMeVoiceUpload({
        config,
        mimeType: "image/png",
        sizeBytes: 1200,
        durationSeconds: null,
        purpose: null,
      }).ok,
      true
    );
    assert.equal(
      validateCeleMeVoiceUpload({
        config,
        mimeType: "audio/webm",
        sizeBytes: 1200,
        durationSeconds: 12,
        measuredDurationSeconds: 90,
        purpose: "voice",
      }).ok,
      false
    );
    assert.equal(
      validateCeleMeVoiceUpload({
        config,
        mimeType: "audio/webm",
        sizeBytes: 1200,
        durationSeconds: null,
        purpose: null,
      }).ok,
      false
    );
  });

  it("keeps calling deferred and not activatable by an ordinary admin toggle", () => {
    const registry = getCeleMeCallingRegistry({ CELEME_CALLS_ENABLED: "true" });
    assert.equal(registry.classification, "DEFERRED — NOT AVAILABLE TO CUSTOMERS");
    assert.equal(registry.customerAvailable, false);
    assert.equal(registry.ordinaryAdminCanActivate, false);
    assert.equal(registry.implementationPreserved, true);
    assert.equal(registry.implementationStatus, "PRESERVED");
    assert.ok(registry.estimatedOperationalRequirements.length > 0);
    assert.ok(registry.activationRequirements.includes("Founder approval"));
  });
});
