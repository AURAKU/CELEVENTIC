import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  platformPasswordResetAllowed,
  productionPlatformPasswordResetForbidden,
} from "../ensure-platform-accounts";

describe("platform password reset guards", () => {
  it("refuses FORCE_RESET_ADMIN_PASSWORD in production", () => {
    assert.equal(
      productionPlatformPasswordResetForbidden({
        NODE_ENV: "production",
        FORCE_RESET_ADMIN_PASSWORD: "true",
      }),
      true
    );
    assert.equal(
      platformPasswordResetAllowed({
        NODE_ENV: "production",
        FORCE_RESET_ADMIN_PASSWORD: "true",
      }),
      false
    );
  });

  it("does not reset existing production hashes when the flag is false or unset", () => {
    assert.equal(
      productionPlatformPasswordResetForbidden({
        NODE_ENV: "production",
        FORCE_RESET_ADMIN_PASSWORD: "false",
      }),
      false
    );
    assert.equal(
      platformPasswordResetAllowed({
        NODE_ENV: "production",
      }),
      false
    );
  });

  it("allows an explicit non-production reset only when the flag is true", () => {
    assert.equal(
      platformPasswordResetAllowed({
        NODE_ENV: "development",
        FORCE_RESET_ADMIN_PASSWORD: "true",
      }),
      true
    );
    assert.equal(
      platformPasswordResetAllowed({
        NODE_ENV: "test",
        FORCE_RESET_ADMIN_PASSWORD: "false",
      }),
      false
    );
  });
});
