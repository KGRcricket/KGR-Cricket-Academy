import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per signed-in user (cookies + row-level security), so we use
  // plain request-time rendering instead of Cache Components / partial prefetching.
  async headers() {
    // Large and never changed under the same name, so phones download them once.
    return [{ source: "/ocr/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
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
