import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { YOU_HUB_LINKS as NAV_YOU_HUB } from "../../../../packages/contracts/src/navigation";
import { buildAppLauncherItems } from "../app-launcher";
import { getEcosystemProduct } from "../brand-registry";
import {
  CELEAI_SPECIALIZED_AGENTS,
  DEFAULT_CELEAI_SAFETY_GUARDRAIL,
} from "../celeai-contracts";
import {
  CELEPOCKET_SPECIALIZED_AGENTS,
  DEFAULT_CELEPOCKET_SAFETY_GUARDRAIL,
} from "../celepocket-contracts";
import {
  CELEPOCKET_COPY,
  CELEPOCKET_LEGACY_ENV,
  CELEPOCKET_LEGACY_FLAG,
  CELEPOCKET_LEGACY_PRODUCT_ID,
  CELEPOCKET_PRODUCT_NAME,
  celepocketApiProduct,
  celepocketCopy,
  isLegacyCeleAiFlag,
  isLegacyCeleAiProductName,
  resolveCelePocketDisplayName,
} from "../celepocket-identity";
import { ECOSYSTEM_FEATURE_DEFINITIONS } from "../feature-flags";
import { YOU_HUB_LINKS } from "../shell-catalog";
import { searchAuthorizedQuickActionsAndServices } from "../universal-search";

function placeholders(value: string) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
}

describe("CelePocket public identity", () => {
  it("keeps en, fr, and zh copy with the same placeholders", () => {
    for (const key of Object.keys(CELEPOCKET_COPY) as Array<keyof typeof CELEPOCKET_COPY>) {
      const row = CELEPOCKET_COPY[key];
      assert.ok(row.en.trim().length > 0, key);
      assert.equal(placeholders(row.fr), placeholders(row.en), key);
      assert.equal(placeholders(row.zh), placeholders(row.en), key);
    }
    assert.equal(celepocketCopy("slogan", "fr-FR"), CELEPOCKET_COPY.slogan.fr);
    assert.equal(celepocketCopy("slogan", "zh-CN"), CELEPOCKET_COPY.slogan.zh);
    assert.equal(
      celepocketCopy("gatedBody", "en", { product: CELEPOCKET_PRODUCT_NAME }),
      CELEPOCKET_COPY.gatedBody.en.replace("{product}", CELEPOCKET_PRODUCT_NAME)
    );
  });

  it("maps legacy CeleAI identifiers to CelePocket and leaves other products alone", () => {
    for (const legacy of ["CeleAI", "celeai", "cele-ai", "cele_ai", "Cele AI", "  CeleAI  "]) {
      assert.equal(isLegacyCeleAiProductName(legacy), true, legacy);
      assert.equal(resolveCelePocketDisplayName(legacy), CELEPOCKET_PRODUCT_NAME, legacy);
    }
    assert.equal(isLegacyCeleAiFlag("celeaiPreview"), true);
    assert.equal(isLegacyCeleAiFlag(CELEPOCKET_LEGACY_ENV), true);
    assert.equal(resolveCelePocketDisplayName(CELEPOCKET_LEGACY_FLAG), CELEPOCKET_PRODUCT_NAME);
    assert.equal(resolveCelePocketDisplayName(""), CELEPOCKET_PRODUCT_NAME);
    assert.equal(resolveCelePocketDisplayName(null), CELEPOCKET_PRODUCT_NAME);
    assert.equal(resolveCelePocketDisplayName("CelePocket"), "CelePocket");
    assert.equal(resolveCelePocketDisplayName("CeleYou"), "CeleYou");
    assert.equal(resolveCelePocketDisplayName("CeleMe"), "CeleMe");
    assert.equal(isLegacyCeleAiProductName("CeleYou"), false);
  });

  it("registers CelePocket as the public name while preserving the celeai id and flag", () => {
    const product = getEcosystemProduct("celeai");
    assert.equal(product.id, CELEPOCKET_LEGACY_PRODUCT_ID);
    assert.equal(product.displayName, CELEPOCKET_PRODUCT_NAME);
    assert.equal(product.isWorkingName, false);
    assert.equal(product.internalNamespace, "celeai");
    assert.equal(product.featureFlag, CELEPOCKET_LEGACY_FLAG);
    assert.equal(product.tagline, CELEPOCKET_COPY.slogan.en);
    assert.equal(product.primaryRoute, "/dashboard/celepocket");
    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celeaiPreview.envVar, CELEPOCKET_LEGACY_ENV);
    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celeaiPreview.defaultEnabled, false);
    assert.match(ECOSYSTEM_FEATURE_DEFINITIONS.celeaiPreview.description, /CelePocket/);
    assert.doesNotMatch(ECOSYSTEM_FEATURE_DEFINITIONS.celeaiPreview.description, /working name/i);
  });

  it("shows the slogan in the launcher and You hub, and keeps the preview gate honest", () => {
    const off = buildAppLauncherItems({ NODE_ENV: "test" });
    const pocketOff = off.find((item) => item.id === "celeai");
    assert.equal(pocketOff?.label, CELEPOCKET_PRODUCT_NAME);
    assert.equal(pocketOff?.purpose, CELEPOCKET_COPY.slogan.en);
    assert.equal(pocketOff?.availabilityLabel, "Preview not enabled");
    assert.equal(pocketOff?.navigable, true);
    assert.equal(pocketOff?.href, "/dashboard/celepocket");

    const on = buildAppLauncherItems({
      NODE_ENV: "test",
      NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW: "true",
    });
    const pocketOn = on.find((item) => item.id === "celeai");
    assert.equal(pocketOn?.label, CELEPOCKET_PRODUCT_NAME);
    assert.equal(pocketOn?.availabilityLabel, "Early access");

    const shell = YOU_HUB_LINKS.find((link) => link.id === "celepocket");
    const nav = NAV_YOU_HUB.find((link) => link.id === "celepocket");
    assert.equal(shell?.title, CELEPOCKET_PRODUCT_NAME);
    assert.equal(shell?.description, CELEPOCKET_COPY.slogan.en);
    assert.equal(nav?.title, CELEPOCKET_PRODUCT_NAME);
    assert.equal(nav?.description, CELEPOCKET_COPY.slogan.en);
  });

  it("returns CelePocket when someone searches the legacy CeleAI name", () => {
    for (const query of ["CeleAI", "cele ai", "cele-ai"]) {
      const hits = searchAuthorizedQuickActionsAndServices(query, "ORGANIZER");
      const pocket = hits.find((hit) => hit.id === "celeai");
      assert.ok(pocket, query);
      assert.equal(pocket?.title, CELEPOCKET_PRODUCT_NAME);
      assert.equal(pocket?.subtitle, CELEPOCKET_COPY.slogan.en);
      assert.equal(pocket?.href, "/dashboard/celepocket");
    }
  });

  it("keeps life, work, and business use free of an event requirement", () => {
    assert.match(CELEPOCKET_COPY.localReady.en, /CelePocket does not require an event\./);
    assert.match(CELEPOCKET_COPY.localReady.en, /Memory, tasks, and the local calendar are available/);
    assert.doesNotMatch(CELEPOCKET_COPY.localReady.en, /requires an event/i);
    assert.match(
      CELEPOCKET_COPY.noEventRequired.en,
      /Life, work, and business use does not require an event\./
    );
    assert.match(CELEPOCKET_COPY.noExternalAction.en, /No external action ran\./);
    assert.match(CELEPOCKET_COPY.localReady.fr, /n'exige pas d'événement/);
    assert.match(CELEPOCKET_COPY.localReady.zh, /不要求/);
  });

  it("aliases the internal CeleAI contracts without replacing them", () => {
    assert.equal(CELEPOCKET_SPECIALIZED_AGENTS, CELEAI_SPECIALIZED_AGENTS);
    assert.equal(DEFAULT_CELEPOCKET_SAFETY_GUARDRAIL, DEFAULT_CELEAI_SAFETY_GUARDRAIL);
    assert.equal(celepocketApiProduct("fr").name, CELEPOCKET_PRODUCT_NAME);
    assert.equal(celepocketApiProduct("fr").slogan, CELEPOCKET_COPY.slogan.fr);
    assert.equal(celepocketApiProduct("en").legacyId, "celeai");
    assert.equal(celepocketApiProduct("en").legacyFlag, "celeaiPreview");
  });
});
