import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: { include: ["tests/{unit,integration}/**/*.test.ts"], fileParallelism: false, testTimeout: 20_000, hookTimeout: 40_000 },
});
