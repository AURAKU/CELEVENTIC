import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const candidate = "/home/celeadmin/apps/celeventic-release-a-998b841";
const middleware = readFileSync(`${candidate}/src/middleware.ts`, "utf8");
const helper = readFileSync(`${candidate}/src/lib/auth/local-callback-origin.ts`, "utf8");
const checkpoint = readFileSync(
  "/home/celeadmin/apps/celeventic-integration/artifacts/assignment-08-release-engineering/release-a-candidate/checkpoint-middleware.ts",
  "utf8"
);

function mustInclude(src, needle, label) {
  assert.equal(src.includes(needle), true, `missing ${label}: ${needle}`);
}

function mustExclude(src, needle, label) {
  assert.equal(src.includes(needle), false, `unexpected ${label}: ${needle}`);
}

mustInclude(middleware, 'signIn: "/auth/login"', "canonical login path");
mustInclude(middleware, "authorized: () => true", "enter middleware body");
mustInclude(middleware, 'redirectUrl(req, "/auth/login")', "unsigned login redirect");
mustInclude(middleware, "token.invalid", "invalid session gate");
mustInclude(middleware, 'login.searchParams.set("callbackUrl", callback)', "relative callback");
mustInclude(middleware, 'path.startsWith("/dashboard")', "dashboard protection");
mustInclude(middleware, 'path.startsWith("/admin")', "admin protection");
mustInclude(middleware, "canAccessAdminPanel(role)", "admin role gate");
mustInclude(middleware, 'error=admin_forbidden', "unauthorized admin refusal");
mustInclude(middleware, 'path.startsWith("/dashboard/invitations")', "invitation first-run path preserved");
mustInclude(middleware, 'path.startsWith("/dashboard/messages")', "messages first-run path preserved");
mustInclude(middleware, 'path.startsWith("/dashboard/business-card")', "CeleYou first-run path preserved");
mustInclude(middleware, 'matcher: ["/dashboard/:path*", "/admin/:path*", "/auth/:path*", "/vendor/onboarding"]', "matcher unchanged");
mustExclude(middleware, "/api/auth/signin", "next-auth default sign-in path");
mustExclude(middleware, "incompleteOnboardingRedirectsToGettingStarted", "integration-head first-run helper");
mustExclude(middleware, "celeme", "CeleMe bundle");
mustExclude(middleware, "CelePay", "CelePay bundle");
mustExclude(middleware, "CelePalm", "CelePalm bundle");

mustInclude(helper, 'from "@/lib/app-url"', "checkpoint app-url import");
mustInclude(helper, "DEFAULT_PRODUCTION_URL", "checkpoint canonical origin");
mustInclude(helper, 'CANONICAL_PUBLIC_HOST = "www.celeventic.com"', "canonical host");
mustExclude(helper, "CANONICAL_PUBLIC_HOST, CANONICAL_PUBLIC_ORIGIN", "integration-head app-url exports");

mustInclude(checkpoint, "authorized: ({ token, req })", "checkpoint next-auth authorized gate");
mustInclude(checkpoint, "return !!token && !token.invalid", "checkpoint invalid-session refusal");
mustExclude(checkpoint, "localRedirectBase", "checkpoint has no origin helper");

console.log("middleware-source-review: PASS");
