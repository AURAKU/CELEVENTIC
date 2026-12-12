import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { canAccessAdminPanel } from "@/lib/rbac";
import { localRedirectBase } from "@/lib/auth/local-callback-origin";
import { safeNextPath } from "@/lib/auth/safe-next-path";
import type { UserRole } from "@prisma/client";

function redirectUrl(
  req: { headers: Headers; nextUrl: { origin: string } },
  path: string
) {
  const base = localRedirectBase({
    nextOrigin: req.nextUrl.origin,
    host: req.headers.get("host"),
    forwardedHost: req.headers.get("x-forwarded-host"),
    forwardedProto: req.headers.get("x-forwarded-proto"),
    nodeEnv: process.env.NODE_ENV ?? "development",
  });
  return new URL(path, base);
}

function needsConsumerAccountIntent(
  token: { accountType?: string | null; onboardingCompletedAt?: string | Date | null } | null | undefined,
  role: UserRole | undefined
) {
  if (!token || token.accountType) return false;
  if (role === "VENDOR" || role === "STAFF") return false;
  if (token.onboardingCompletedAt) return false;
  return true;
}

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;
    const adminViewMode = req.cookies.get("admin_view_mode")?.value;
    const role = token?.role as UserRole | undefined;

    if (path.startsWith("/auth") && token) {
      if (
        path.startsWith("/auth/onboarding/intent") ||
        path.startsWith("/auth/forgot-password") ||
        path.startsWith("/auth/reset-password")
      ) {
        return NextResponse.next();
      }
      const isVendorIncomplete =
        (token.accountType === "VENDOR" || role === "VENDOR") && !token.onboardingCompletedAt;
      const needsAccountIntent = needsConsumerAccountIntent(token, role);
      const callback = safeNextPath(req.nextUrl.searchParams.get("callbackUrl"));
      const dest = needsAccountIntent
        ? "/auth/onboarding/intent"
        : isVendorIncomplete
          ? "/vendor/onboarding"
          : !token.onboardingCompletedAt && role !== "VENDOR" && token.accountType !== "VENDOR"
            ? "/dashboard/getting-started"
            : role && canAccessAdminPanel(role) && adminViewMode !== "user"
              ? "/admin"
              : callback || "/dashboard";
      return NextResponse.redirect(redirectUrl(req, dest));
    }

    if (path.startsWith("/admin")) {
      if (!role || !canAccessAdminPanel(role)) {
        return NextResponse.redirect(redirectUrl(req, "/dashboard?error=admin_forbidden"));
      }
      // Organizer “user view” cookie blocks /admin until return-to-admin clears it.
      // Do not also gate on token.isAdminView here, that JWT flag is optional and
      // was stranding live-domain admins when only the cookie had been cleared.
      if (adminViewMode === "user") {
        return NextResponse.redirect(redirectUrl(req, "/dashboard"));
      }
    }

    const isVendor = token?.accountType === "VENDOR" || role === "VENDOR";
    const needsAccountIntent = needsConsumerAccountIntent(token, role);

    if (
      needsAccountIntent &&
      (path.startsWith("/dashboard") || path.startsWith("/vendor/onboarding"))
    ) {
      return NextResponse.redirect(redirectUrl(req, "/auth/onboarding/intent"));
    }

    const vendorOnboardingIncomplete = isVendor && !token?.onboardingCompletedAt;

    if (vendorOnboardingIncomplete && path.startsWith("/dashboard") && !path.startsWith("/dashboard/vendor-portal/signup")) {
      return NextResponse.redirect(redirectUrl(req, "/vendor/onboarding"));
    }

    const firstRunAllowed =
      path === "/dashboard" ||
      path.startsWith("/dashboard/getting-started") ||
      path.startsWith("/dashboard/help") ||
      path.startsWith("/dashboard/events") ||
      path.startsWith("/dashboard/settings") ||
      path.startsWith("/dashboard/invitations") ||
      path.startsWith("/dashboard/messages") ||
      path.startsWith("/dashboard/guests") ||
      path.startsWith("/dashboard/design-studio") ||
      path.startsWith("/dashboard/business-card") ||
      path.startsWith("/dashboard/qr-admission");

    const generalOnboardingIncomplete =
      token &&
      !token.onboardingCompletedAt &&
      !isVendor &&
      Boolean(token.accountType) &&
      path.startsWith("/dashboard") &&
      !firstRunAllowed;

    if (generalOnboardingIncomplete) {
      const dest = redirectUrl(req, "/dashboard/getting-started");
      const intent = req.nextUrl.searchParams.get("intent");
      if (intent === "join") dest.searchParams.set("intent", "join");
      return NextResponse.redirect(dest);
    }

    if (vendorOnboardingIncomplete && path === "/dashboard/vendor-portal") {
      return NextResponse.redirect(redirectUrl(req, "/vendor/onboarding"));
    }

    if (!vendorOnboardingIncomplete && path.startsWith("/vendor/onboarding") && token) {
      return NextResponse.redirect(redirectUrl(req, "/dashboard/vendor-portal"));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const path = req.nextUrl.pathname;
        if (
          path.startsWith("/dashboard") ||
          path.startsWith("/admin") ||
          path.startsWith("/vendor/onboarding")
        ) {
          return !!token && !token.invalid;
        }
        return true;
      },
    },
  }
);

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/auth/:path*", "/vendor/onboarding"],
};
