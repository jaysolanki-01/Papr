import type { NextConfig } from "next";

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
      // New-signup emails point here; the onboarding page lives at /onboarding
      { source: "/account/onboarding", destination: "/onboarding", permanent: false },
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
      {
        // Allow PDF routes to be embedded in an iframe on the same origin
        source: "/api/:type(invoices|proposals)/:id/pdf",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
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
