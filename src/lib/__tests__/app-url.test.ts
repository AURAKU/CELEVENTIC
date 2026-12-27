import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPasswordResetUrl } from "@/lib/auth/password-reset";
import {
  isLocalHost,
  isCeleventicDomain,
  isPrivateNetworkHost,
  isApprovedCeleYouShareOrigin,
  isApprovedPreviewOrigin,
  previewOriginMatchesConfigured,
  isIntegrationPreviewClass,
  isProductionPublicClass,
  resolveAppUrl,
  sanitizePublicUrl,
  celeYouGuestOrigin,
  celeYouProductionOrigin,
  getCeleYouShareOrigin,
  customerShareOrigin,
  refusalForOutboundCustomerUrl,
  pinOwnedCustomerUrl,
  DEFAULT_PRODUCTION_URL,
} from "../app-url";

/**
 * Node's ProcessEnv marks NODE_ENV readonly. Swap in a copy for the assertion
 * and put the original environment object back afterward.
 */
function withNodeEnv(nodeEnv: "production" | "development", run: () => void) {
  const current = process.env;
  const nextEnv: NodeJS.ProcessEnv = { ...current, NODE_ENV: nodeEnv };
  delete nextEnv.CELEVENTIC_APP_ENV;
  delete nextEnv.CELEVENTIC_PAYMENT_ENV;
  process.env = nextEnv;
  try {
    run();
  } finally {
    process.env = current;
  }
}

describe("isLocalHost", () => {
  it("flags localhost, 127.0.0.1, 0.0.0.0, and .local hosts", () => {
    assert.equal(isLocalHost("localhost:3000"), true);
    assert.equal(isLocalHost("http://localhost:3000/invite/abc"), true);
    assert.equal(isLocalHost("127.0.0.1:3000"), true);
    assert.equal(isLocalHost("0.0.0.0"), true);
    assert.equal(isLocalHost("0.0.0.0:3000"), true);
    assert.equal(isLocalHost("mybox.local"), true);
  });

  it("does not flag live Celeventic domains", () => {
    assert.equal(isLocalHost("www.celeventic.com"), false);
    assert.equal(isLocalHost("https://www.celeventic.com/invite/abc"), false);
  });
});

describe("isCeleventicDomain", () => {
  it("recognizes owned hosts without approving them as public app URLs", () => {
    assert.equal(isCeleventicDomain("www.celeventic.com"), true);
    assert.equal(isCeleventicDomain("celeventic.org"), true);
    assert.equal(isCeleventicDomain("https://www.celeventic.online/invite/x"), true);
    assert.equal(isCeleventicDomain("localhost"), false);
    assert.equal(isApprovedCeleYouShareOrigin("https://celeventic.org"), false);
    assert.equal(isApprovedCeleYouShareOrigin("https://celeventic.com"), false);
    assert.equal(isApprovedCeleYouShareOrigin("https://www.celeventic.online"), false);
    assert.equal(isApprovedCeleYouShareOrigin("https://cards.celeventic.com"), false);
  });
});

describe("integration preview origins", () => {
  it("recognizes tailnet https preview hosts and integration app env", () => {
    assert.equal(
      isApprovedPreviewOrigin("https://celeventic-dev-01.tailb4e137.ts.net:8443"),
      true
    );
    assert.equal(isApprovedPreviewOrigin("https://evil.example"), false);
    assert.equal(isApprovedPreviewOrigin("https://evil.ts.net"), true);
    assert.equal(
      previewOriginMatchesConfigured(
        "https://evil.ts.net",
        "https://celeventic-dev-01.tailb4e137.ts.net:8443"
      ),
      false
    );
    assert.equal(
      previewOriginMatchesConfigured("http://localhost:3000", "http://localhost:3000"),
      false
    );
    withNodeEnv("production", () => {
      process.env.CELEVENTIC_APP_ENV = "preview";
      process.env.NEXT_PUBLIC_APP_URL = "https://celeventic-dev-01.tailb4e137.ts.net:8443";
      assert.equal(isIntegrationPreviewClass(), true);
      assert.equal(isProductionPublicClass(), false);
      assert.equal(
        resolveAppUrl({
          host: "celeventic-dev-01.tailb4e137.ts.net:8443",
          protocol: "https",
          nodeEnv: "production",
          appEnv: "preview",
          envUrl: process.env.NEXT_PUBLIC_APP_URL,
        }),
        "https://celeventic-dev-01.tailb4e137.ts.net:8443"
      );
      assert.equal(
        customerShareOrigin("https://www.celeventic.com"),
        "https://celeventic-dev-01.tailb4e137.ts.net:8443"
      );
      assert.equal(
        celeYouProductionOrigin("http://localhost:3000"),
        "https://celeventic-dev-01.tailb4e137.ts.net:8443"
      );
      assert.equal(
        customerShareOrigin("https://other-box.tailb4e137.ts.net:8443"),
        "https://celeventic-dev-01.tailb4e137.ts.net:8443"
      );
      assert.equal(
        resolveAppUrl({
          host: "evil.ts.net",
          protocol: "https",
          nodeEnv: "production",
          appEnv: "preview",
          envUrl: process.env.NEXT_PUBLIC_APP_URL,
        }),
        "https://celeventic-dev-01.tailb4e137.ts.net:8443"
      );
    });
  });
});

describe("resolveAppUrl", () => {
  it("prefers a non-localhost request host over everything else", () => {
    const url = resolveAppUrl({
      host: "www.celeventic.com",
      protocol: "https",
      envUrl: "http://localhost:3000",
      nodeEnv: "production",
    });
    assert.equal(url, "https://www.celeventic.com");
  });

  it("never trusts a localhost request host, even in production", () => {
    // Reproduces a reverse-proxy misconfiguration where the Host header the
    // Next.js process sees is the internal proxy target, not the public domain.
    const url = resolveAppUrl({
      host: "127.0.0.1:3000",
      envUrl: undefined,
      nodeEnv: "production",
    });
    assert.equal(url, DEFAULT_PRODUCTION_URL);
  });

  it("ignores a localhost NEXT_PUBLIC_APP_URL in production and falls back safely", () => {
    // Reproduces a `.env` copied verbatim from a local dev machine to Hostinger.
    const url = resolveAppUrl({
      host: undefined,
      envUrl: "http://localhost:3000",
      nodeEnv: "production",
    });
    assert.equal(url, DEFAULT_PRODUCTION_URL);
  });

  it("does not treat celeventic.org as the public app URL", () => {
    const url = resolveAppUrl({ envUrl: "https://celeventic.org", nodeEnv: "production" });
    assert.equal(url, DEFAULT_PRODUCTION_URL);
  });

  it("uses the canonical origin when production has no configured origin", () => {
    const url = resolveAppUrl({ nodeEnv: "production", envUrl: "", host: "" });
    assert.equal(url, "https://www.celeventic.com");
    assert.equal(url.includes("localhost"), false);
  });

  it("rejects forged, private, apex, and alternate hosts for public links", () => {
    for (const host of ["evil.example", "10.0.0.8", "127.0.0.1", "0.0.0.0", "celeventic.com", "celeventic.org"]) {
      const url = resolveAppUrl({ host, protocol: "https", nodeEnv: "production", envUrl: "" });
      assert.equal(url, "https://www.celeventic.com", host);
    }
  });

  it("rejects X-Forwarded-Proto http in production", () => {
    const url = resolveAppUrl({
      host: "www.celeventic.com",
      protocol: "http",
      nodeEnv: "production",
      envUrl: "",
    });
    assert.equal(url, "https://www.celeventic.com");
  });

  it("only falls back to localhost outside of production", () => {
    const url = resolveAppUrl({ nodeEnv: "development", envUrl: "" });
    assert.equal(url, "http://localhost:3000");
  });

  it("keeps an explicit loopback port in development and ignores a forged host", () => {
    assert.equal(
      resolveAppUrl({ host: "localhost:3025", protocol: "http", nodeEnv: "development", envUrl: "" }),
      "http://localhost:3025"
    );
    assert.equal(
      resolveAppUrl({ host: "127.0.0.1:3025", nodeEnv: "development", envUrl: "" }),
      "http://127.0.0.1:3025"
    );
    assert.equal(
      resolveAppUrl({ host: "evil.example", protocol: "https", nodeEnv: "development", envUrl: "" }),
      "http://localhost:3000"
    );
  });
});

describe("outbound customer URLs", () => {
  it("does not let a malicious host become a password-reset or payment callback URL", () => {
    const reset = buildPasswordResetUrl("https://evil.example", "tok", "production");
    assert.equal(reset, "https://www.celeventic.com/auth/reset-password?token=tok");
    assert.equal(reset.includes("evil.example"), false);
    assert.equal(buildPasswordResetUrl("http://localhost:3000", "tok", "development").startsWith("http://localhost:3000/"), true);
    assert.throws(() => buildPasswordResetUrl("https://evil.example", "tok", "development"));
    assert.equal(
      refusalForOutboundCustomerUrl("https://evil.example/dashboard/wallet?payment=callback", "production"),
      "Refusing to open checkout because the return URL is not the canonical Celeventic origin."
    );
    assert.equal(
      refusalForOutboundCustomerUrl("https://www.celeventic.com/dashboard/wallet?payment=callback", "production"),
      null
    );
    assert.equal(
      refusalForOutboundCustomerUrl("http://localhost:3000/dashboard/wallet?payment=callback", "development"),
      null
    );
    assert.equal(pinOwnedCustomerUrl("https://celeventic.com/invite/abc?guest=1"), "https://www.celeventic.com/invite/abc?guest=1");
    assert.equal(pinOwnedCustomerUrl("https://media.celeventic.com/a.png"), "https://media.celeventic.com/a.png");
    withNodeEnv("production", () => {
      assert.equal(customerShareOrigin("https://celeventic.com"), "https://www.celeventic.com");
      assert.equal(customerShareOrigin("http://10.0.0.8:3000"), "https://www.celeventic.com");
    });
    withNodeEnv("development", () => {
      assert.equal(customerShareOrigin("http://localhost:3025"), "http://localhost:3025");
      assert.equal(customerShareOrigin("https://evil.example"), "http://localhost:3000");
    });
  });
});

describe("CeleYou share origin", () => {
  it("keeps guest QR and NFC on the canonical origin during local development", () => {
    withNodeEnv("development", () => {
      process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
      process.env.NEXTAUTH_URL = "http://localhost:3000";
      process.env.CELEVENTIC_APP_ENV = "development";
      assert.equal(celeYouProductionOrigin("http://localhost:3000"), DEFAULT_PRODUCTION_URL);
      assert.equal(celeYouGuestOrigin("http://127.0.0.1:3000"), DEFAULT_PRODUCTION_URL);
      assert.equal(getCeleYouShareOrigin(), DEFAULT_PRODUCTION_URL);
      assert.doesNotMatch(celeYouProductionOrigin("http://localhost:3000"), /localhost|127\.0\.0\.1/);
    });
  });

  it("never encodes localhost into guest-facing QR, NFC, or share links", () => {
    withNodeEnv("production", () => {
      assert.equal(isLocalHost(getCeleYouShareOrigin()), false);
      assert.equal(celeYouGuestOrigin("http://localhost:3000"), DEFAULT_PRODUCTION_URL);
      assert.equal(celeYouGuestOrigin("http://127.0.0.1:3000"), DEFAULT_PRODUCTION_URL);
      assert.equal(celeYouGuestOrigin("https://www.celeventic.com"), "https://www.celeventic.com");
      assert.match(getCeleYouShareOrigin(), /^https:\/\//);
    });
  });

  it("rejects private IPs, preview hosts, credentials, and http for encoded guest origins", () => {
    withNodeEnv("production", () => {
    assert.equal(isPrivateNetworkHost("192.168.1.20:3000"), true);
    assert.equal(isPrivateNetworkHost("10.0.0.8"), true);
    assert.equal(isPrivateNetworkHost("172.16.4.2"), true);
    assert.equal(isPrivateNetworkHost("www.celeventic.com"), false);
    assert.equal(isApprovedCeleYouShareOrigin("https://www.celeventic.com"), true);
    assert.equal(isApprovedCeleYouShareOrigin("https://celeventic.com"), false);
    assert.equal(isApprovedCeleYouShareOrigin("https://celeventic.org"), false);
    assert.equal(isApprovedCeleYouShareOrigin("http://www.celeventic.com"), false);
    assert.equal(isApprovedCeleYouShareOrigin("https://celeyou-preview.vercel.app"), false);
    assert.equal(celeYouProductionOrigin("http://192.168.1.20:3000"), DEFAULT_PRODUCTION_URL);
    assert.equal(celeYouProductionOrigin("http://www.celeventic.com/"), "https://www.celeventic.com");
    assert.equal(celeYouProductionOrigin("https://celeventic.org"), DEFAULT_PRODUCTION_URL);
    assert.equal(celeYouProductionOrigin("https://celeventic.com"), DEFAULT_PRODUCTION_URL);
    assert.equal(celeYouProductionOrigin("https://user:pass@www.celeventic.com"), DEFAULT_PRODUCTION_URL);
    assert.equal(celeYouGuestOrigin("https://celeyou-preview.vercel.app"), DEFAULT_PRODUCTION_URL);
    assert.doesNotMatch(celeYouProductionOrigin("http://localhost:3000"), /localhost|127\.0\.0\.1|192\.168/);
    });
  });
});

describe("sanitizePublicUrl", () => {
  it("rewrites a stale localhost URL onto the live base, preserving path/query", () => {
    const result = sanitizePublicUrl(
      "http://localhost:3000/invite/abc123?guest=xyz",
      "https://www.celeventic.com"
    );
    assert.equal(result, "https://www.celeventic.com/invite/abc123?guest=xyz");
  });

  it("leaves the media CDN and an already-live URL untouched", () => {
    assert.equal(
      sanitizePublicUrl("https://media.celeventic.com/posters/a.png", "https://www.celeventic.com"),
      "https://media.celeventic.com/posters/a.png"
    );
    const result = sanitizePublicUrl(
      "https://www.celeventic.com/invite/abc123",
      "https://www.celeventic.com"
    );
    assert.equal(result, "https://www.celeventic.com/invite/abc123");
  });

  it("handles a bare localhost string that fails URL parsing", () => {
    const result = sanitizePublicUrl("localhost:3000/invite/abc", "https://www.celeventic.com");
    assert.doesNotMatch(result, /localhost/);
  });
});
