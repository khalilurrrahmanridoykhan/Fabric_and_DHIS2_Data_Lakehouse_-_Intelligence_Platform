import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // lib/data/snapshot.ts reads this file at request time via a dynamic
  // fs.readFile call, which Next's build-time trace can miss - declare it
  // explicitly so every route's serverless function ships it.
  outputFileTracingIncludes: {
    "/**": ["data/snapshot.json"],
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
