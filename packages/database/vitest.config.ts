import { defineConfig } from "vitest/config";

export default defineConfig({
  // PGlite boots a WASM Postgres per test file; allow time for migrations.
  test: { testTimeout: 30_000, hookTimeout: 60_000 },
});
