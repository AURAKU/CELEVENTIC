import type { Metadata, Viewport } from "next";
import { cinzel, cormorant, playfair, poppins } from "@/lib/invitation-fonts";
import { Providers } from "@/components/providers";
import { APP_NAME, BRAND } from "@/lib/constants";
import { rootLayoutMetadata } from "@/lib/seo/metadata";
import { INSPECTOR_ATTR_GUARD_SCRIPT } from "@/lib/dev/inspector-attr-guard";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { htmlLang } from "@/lib/i18n/constants";
import "./globals.css";

export const metadata: Metadata = {
  ...rootLayoutMetadata(),
  keywords: [
    "digital invitations",
    "event tickets",
    "RSVP",
    "event management",
    "QR admission",
    "seating chart",
    "Celeventic",
  ],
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
  // Browser zoom and text resize stay available (WCAG 2.2 AA).
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, messages } = await getSafeServerI18nState();

  return (
    <html lang={htmlLang(locale)} suppressHydrationWarning>
      <head>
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
