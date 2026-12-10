import { defineConfig } from "vitest/config";

// 画面の E2E(実ブラウザ)。`npm run build` のあとに `npm run e2e`。通常の `npm test` には含めない。
export default defineConfig({
  test: {
    include: ["e2e/**/*.e2e.test.ts"],
    environment: "node",
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
