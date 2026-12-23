import type { NextConfig } from "next";
import { siteUrl } from "./src/lib/site-url";

const isDev = process.env.NODE_ENV !== "production";
// HTTPS-only directives are skipped when the site itself is served over http (e.g. `next start` on localhost).
const isHttps = !isDev && siteUrl().startsWith("https://");

function origin(u?: string) {
  try {
    return u ? new URL(u).origin : "";
  } catch {
    return "";
  }
}

/** Third-party origins the app talks to. Storage/CDN origins come from the environment. */
const storageOrigins = [origin(process.env.S3_PUBLIC_BASE_URL), origin(process.env.VIDEO_CDN_BASE_URL), origin(process.env.S3_ENDPOINT)].filter(Boolean);
const video = ["https://stream.mux.com", "https://image.mux.com", "https://*.cloudflarestream.com", "https://videodelivery.net"];
const uploads = ["https://storage.googleapis.com", "https://upload.cloudflarestream.com", "https://upload.videodelivery.net", "https://*.r2.cloudflarestorage.com", "https://*.amazonaws.com"];

const csp = [
  "default-src 'self'",
  // Next.js injects inline bootstrap scripts; Razorpay Checkout loads its own script.
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} https://checkout.razorpay.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://lh3.googleusercontent.com ${video.join(" ")} ${storageOrigins.join(" ")}`,
  "font-src 'self' data:",
  `media-src 'self' blob: ${video.join(" ")} ${storageOrigins.join(" ")}`,
  `connect-src 'self' https://lumberjack.razorpay.com https://api.razorpay.com ${video.join(" ")} ${uploads.join(" ")} ${storageOrigins.join(" ")} ${isDev ? "ws:" : ""}`,
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
  ...(isHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Netlify builds on Ubuntu but runs on Amazon Linux: leave the build machine's database engine out of the upload.
  ...(process.env.NETLIFY ? { outputFileTracingExcludes: { "**": ["node_modules/.prisma/client/libquery_engine-debian*", "node_modules/typescript/**"] } } : {}),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp.replace(/\s{2,}/g, " ") },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\")" },
          ...(!isHttps ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
        ],
      },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  webpack(config, { dev }) {
    // Uploaded media lands in ./storage during development; never treat it as source.
    if (dev) config.watchOptions = { ...config.watchOptions, ignored: ["**/node_modules/**", "**/.git/**", "**/storage/**", "**/public/demo-media/**"] };
    return config;
  },
};

export default nextConfig;
