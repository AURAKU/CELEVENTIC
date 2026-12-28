import type { Metadata, Viewport } from "next";
import { cinzel, cormorant, playfair, poppins } from "@/lib/invitation-fonts";
import { Providers } from "@/components/providers";
import { APP_NAME, APP_TAGLINE, BRAND, BRAND_MOTTO } from "@/lib/constants";
import { DEFAULT_PRODUCTION_URL } from "@/lib/app-url";
import { INSPECTOR_ATTR_GUARD_SCRIPT } from "@/lib/dev/inspector-attr-guard";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { htmlLang } from "@/lib/i18n/constants";
import { APPEARANCE_BOOT_SCRIPT } from "@/lib/theme/appearance";
import "./globals.css";
import "./celeyou-adaptive.css";

export const metadata: Metadata = {
  metadataBase: new URL(DEFAULT_PRODUCTION_URL),
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: `${BRAND_MOTTO}. ${APP_TAGLINE}`,
  keywords: ["events", "tickets", "invitations", "QR", "event management", "global event platform"],
  icons: {
    icon: [
      { url: "/brand/favicon.png", sizes: "48x48", type: "image/png" },
      { url: "/brand/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/brand/apple-icon.png", sizes: "192x192", type: "image/png" }],
    shortcut: "/brand/favicon.png",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: BRAND.primary,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, messages } = await getSafeServerI18nState();

  return (
    <html lang={htmlLang(locale)} suppressHydrationWarning>
      <head>
        <script id="celeventic-appearance-boot" dangerouslySetInnerHTML={{ __html: APPEARANCE_BOOT_SCRIPT }} />
        {process.env.NODE_ENV === "development" ? (
          <script
            id="inspector-attr-guard"
            dangerouslySetInnerHTML={{ __html: INSPECTOR_ATTR_GUARD_SCRIPT }}
          />
        ) : null}
      </head>
      <body className={`${poppins.variable} ${playfair.variable} ${cinzel.variable} ${cormorant.variable} font-sans`} suppressHydrationWarning>
        <Providers initialLocale={locale} initialMessages={messages}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
