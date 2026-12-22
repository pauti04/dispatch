import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./tests/helpers/env.js"],
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
