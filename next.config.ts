import type { NextConfig } from "next";

// Sign-in and sign-up are built in the website repository but live at THIS site's /login and /signup.
// Requests for them are forwarded to the website (Next.js "multi-zones"); the address bar keeps app.paprnow.in.
// "/site-static" carries the website's scripts and styles (its assetPrefix), so they load from this same address.
const website = (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "https://www.paprnow.in").replace(/\/+$/, "");
const forwardedToWebsite = ["/login", "/signup", "/verify-email", "/forgot-password", "/reset-password"];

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
  async rewrites() {
    return {
      beforeFiles: [
        ...forwardedToWebsite.map((source) => ({ source, destination: `${website}${source}` })),
        { source: "/site-static/:path+", destination: `${website}/site-static/:path+` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // Old links and old emails
      { source: "/signup/verify", destination: "/verify-email", permanent: false },
      { source: "/onboarding", destination: "/account/onboarding", permanent: false },
      { source: "/auth/callback", destination: `${website}/auth/callback`, permanent: false },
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
