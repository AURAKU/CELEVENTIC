import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lint the web app only. scripts/ and celeyou-mobile/ are not part of next build.
  eslint: {
    dirs: ["src"],
    // Temporary: creative promote builds were OOM-killed during lint on this host.
    // Revert after promote; typecheck covered by ticketing-studio tests.
    ignoreDuringBuilds: process.env.CELEVENTIC_SKIP_BUILD_LINT === "1",
  },
  typescript: {
    ignoreBuildErrors: process.env.CELEVENTIC_SKIP_BUILD_LINT === "1",
  },
  // Cursor preview uses localhost; Playwright and some tabs use 127.0.0.1.
  // Without this, Next 15 blocks cross-origin /_next chunks and paints the red portal.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Hide the idle N badge so it does not sit on cinematic invitation previews.
  // Compile/runtime errors still open the overlay.
  devIndicators: false,
  // Allows building to a scratch dir (NEXT_DIST_DIR=.next-verify) without clobbering
  // the .next that a running `next start` is serving from.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    optimizePackageImports: ["lucide-react"],
    // Optional host safeguard: NEXT_BUILD_CPUS=1 serializes webpack/SWC workers on tight RAM.
    ...(process.env.NEXT_BUILD_CPUS
      ? { cpus: Math.max(1, Number.parseInt(process.env.NEXT_BUILD_CPUS, 10) || 1) }
      : {}),
  },
  // Disable Next's gzip TransformStream layer. Media is served by Nginx; HTML compression
  // can be handled at the reverse proxy. Reduces one TransformStream pipeline involved in
  // `controller[kState].transformAlgorithm is not a function` races under Node < 24.15.
  compress: false,
  images: {
    // Logo uses quality={100}; declare allowed qualities for Next 15/16
    qualities: [75, 90, 95, 100],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "plus.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "cdn.celeventic.com", pathname: "/**" },
      { protocol: "https", hostname: "celeventic.com", pathname: "/**" },
      { protocol: "https", hostname: "www.celeventic.com", pathname: "/**" },
      { protocol: "https", hostname: "celeventic.org", pathname: "/**" },
      { protocol: "https", hostname: "www.celeventic.org", pathname: "/**" },
      { protocol: "https", hostname: "celeventic.online", pathname: "/**" },
      { protocol: "https", hostname: "www.celeventic.online", pathname: "/**" },
      { protocol: "https", hostname: "assets.mixkit.co", pathname: "/**" },
      { protocol: "https", hostname: "**.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "**.cloudfront.net", pathname: "/**" },
      // Video/media CDN (CloudFront distribution behind a custom domain — see .env.example AWS_CLOUDFRONT_DOMAIN)
      { protocol: "https", hostname: "media.celeventic.com", pathname: "/**" },
    ],
  },
  async rewrites() {
    return [
      { source: "/api/v1/proximity/sessions/join", destination: "/api/digital-business-cards/proximity/sessions/join" },
      { source: "/api/v1/proximity/sessions/:id/exchange", destination: "/api/digital-business-cards/proximity/exchange" },
      { source: "/api/v1/proximity/sessions/:id/:action", destination: "/api/digital-business-cards/proximity/sessions/:id?action=:action" },
      { source: "/api/v1/proximity/sessions/:id", destination: "/api/digital-business-cards/proximity/sessions/:id" },
      { source: "/api/v1/proximity/sessions", destination: "/api/digital-business-cards/proximity/sessions" },
      { source: "/api/v1/proximity/exchange", destination: "/api/digital-business-cards/proximity/exchange" },
      { source: "/api/v1/proximity/history", destination: "/api/digital-business-cards/proximity/history" },
      { source: "/api/v1/celeyou/usernames/availability", destination: "/api/digital-business-cards/usernames/availability" },
    ];
  },
  poweredByHeader: false,
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          "**/.git/**",
          "**/node_modules/**",
          "**/.next/**",
          "**/.next-*/**",
          "**/*.db",
          "**/*.db-wal",
          "**/*.db-shm",
          "**/artifacts/**",
        ],
      };
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=(), payment=()",
          },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value:
              process.env.NODE_ENV === "production"
                ? "public, max-age=31536000, immutable"
                : "no-store",
          },
        ],
      },
      {
        source: "/n/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, no-cache, must-revalidate, max-age=0" },
          { key: "Pragma", value: "no-cache" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/login", destination: "/auth/login", permanent: false },
      { source: "/about", destination: "/legal/about", permanent: false },
      { source: "/contact", destination: "/legal/contact", permanent: false },
      { source: "/faq", destination: "/legal/faq", permanent: false },
      { source: "/privacy", destination: "/legal/privacy", permanent: false },
      { source: "/terms", destination: "/legal/terms", permanent: false },
      // Settings Billing used a non-existent dashboard path; keep bookmarks working
      { source: "/dashboard/marketplace", destination: "/celemarket", permanent: false },
      { source: "/market", destination: "/celemarket", permanent: false },
      { source: "/dashboard/celebusiness", destination: "/dashboard/celemarket", permanent: false },
      // Exact /templates only. /templates/* are static invitation covers in public/templates.
      { source: "/templates", destination: "/invitations/catalogue", permanent: false },
      { source: "/favicon.ico", destination: "/brand/favicon.png", permanent: false },
    ];
  },
};

export default nextConfig;
