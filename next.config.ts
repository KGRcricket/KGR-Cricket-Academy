import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per signed-in user (cookies + row-level security), so we use
  // plain request-time rendering instead of Cache Components / partial prefetching.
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
