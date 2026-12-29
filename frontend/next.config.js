/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== "production";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.koryxa.fr https://clerk.koryxa.fr https://challenges.cloudflare.com https://*.protect.clerk.com https://connect.facebook.net https://www.googletagmanager.com https://www.google-analytics.com",
      "style-src 'self' 'unsafe-inline' https://accounts.koryxa.fr https://clerk.koryxa.fr",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob:",
      "font-src 'self' data:",
      isDev
        ? "connect-src 'self' https: http://localhost:8000 http://127.0.0.1:8000 ws://localhost:3000"
        : "connect-src 'self' https:",
      "frame-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com https://www.facebook.com",
      "worker-src 'self' blob:",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://accounts.koryxa.fr https://www.facebook.com",
    ].join("; "),
  },
];

const nextConfig = {
  images: {
    domains: ["avatars.githubusercontent.com"],
  },
  async redirects() {
    return [
      {
        source: "/histoires",
        destination: "https://stories.koryxa.fr/",
        permanent: true,
      },
      {
        source: "/histoires/series/:id",
        destination: "https://stories.koryxa.fr/series/:id",
        permanent: true,
      },
      {
        source: "/histoires/:id",
        destination: "https://stories.koryxa.fr/lire/:id",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/pyodide/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

module.exports = nextConfig;
