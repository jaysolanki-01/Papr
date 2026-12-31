import type { NextConfig } from "next";

// Sign-in and sign-up live on the website. Old links to the app's former pages, and emails sent before the move, land there.
// Temporary (307) until the move is confirmed on the live site; then switch to permanent.
const website = (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "https://www.paprnow.in").replace(/\/+$/, "");
const MOVED_TO_WEBSITE_PERMANENT = false;
const movedPages = ["/login", "/signup", "/signup/verify", "/forgot-password", "/reset-password", "/auth/callback"];

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/proposals/[id]/pdf": ["./public/*.png", "./public/*.jpg", "./public/fonts/*.ttf"],
    "/api/invoices/[id]/pdf": ["./public/*.png", "./public/*.jpg", "./public/fonts/*.ttf"],
    "/api/parse-pdf": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
  },
  serverExternalPackages: ["pdfjs-dist"],
  experimental: {
    staleTimes: {
      dynamic: 300,
      static: 1800,
    },
  },
  async redirects() {
    return [
      ...movedPages.map((source) => ({
        source,
        destination: `${website}${source === "/signup/verify" ? "/verify-email" : source}`,
        permanent: MOVED_TO_WEBSITE_PERMANENT,
      })),
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
