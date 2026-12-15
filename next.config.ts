import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/** Security headers for every response. */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // covers & avatars (Vercel Blob, Google/GitHub avatars), YouTube thumbnails, pasted image links
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  // jsDelivr: the code room downloads the browser runner's language runtimes into the normal cache (components/code/runtimeAssets.ts)
  `connect-src 'self' https://api.github.com https://cdn.jsdelivr.net${isDev ? " ws: wss:" : ""}`,
  // 'self': the sandboxed code runner (/runner.html) inside code rooms
  "frame-src 'self' https://www.youtube-nocookie.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com https://github.com",
  "object-src 'none'",
].join("; ");

/**
 * The code runner page: always loaded in an iframe sandboxed with only allow-scripts (opaque origin, no cookies).
 * It may download pinned language runtimes from jsDelivr and run WebAssembly; nothing else.
 */
const runnerCsp = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
  "connect-src https://cdn.jsdelivr.net",
  "worker-src blob:",
  "style-src 'unsafe-inline'",
  "frame-ancestors 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // camera, mic and screen capture only for Quant itself (meetings); never for embedded frames
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()" },
          ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
        ],
      },
      {
        // later rules win for the same header: give the runner its own policy, framable only by Quant
        source: "/runner.html",
        headers: [
          { key: "Content-Security-Policy", value: runnerCsp },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), display-capture=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default nextConfig;
