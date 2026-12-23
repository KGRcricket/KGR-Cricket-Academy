import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per signed-in user (cookies + row-level security), so we use
  // plain request-time rendering instead of Cache Components / partial prefetching.
  experimental: {
    // Going back to a page opened in the last 30 seconds is instant. Saving anything clears this at once.
    staleTimes: { dynamic: 30 },
  },
  async headers() {
    // Large and never changed under the same name, so phones download them once.
    return [
      { source: "/ocr/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/logo.svg", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
    ];
  },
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
