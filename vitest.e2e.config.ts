import { defineConfig } from "vitest/config";

// Browser smoke tests against the production build (npm run build first).
// Separate from the unit suite: real Chrome, real network reads of the
// public Firestore data, so slower and run as their own CI step.
export default defineConfig({
  test: {
    include: ["e2e/**/*.e2e.ts"],
    environment: "node",
    globalSetup: ["e2e/global-setup.ts"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
