import path from "node:path";
import { defineConfig } from "vitest/config";

// A separate config so `npm run check:fabric` can run scripts/check-fabric.check.ts
// (a live network call against real Fabric credentials) without that file ever
// being picked up by the normal `npm test` run, which must stay hermetic.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "server-only": path.resolve(import.meta.dirname, "test/server-only-stub.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["scripts/check-fabric.check.ts"],
  },
});
