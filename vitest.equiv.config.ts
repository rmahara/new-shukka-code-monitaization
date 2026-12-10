import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// 新旧の出力比較(verify)で、新しい側(TypeScript)の出力を作る実行設定。`npx vitest run --config vitest.equiv.config.ts`。
// 通常の `npm test` には含めない。出力は analysis/legacy-shukka/equivalence/<領域>/new/ に書く。
export default defineConfig({
  test: {
    include: ["analysis/legacy-shukka/equivalence/runners/*.equiv.test.ts"],
    environment: "node",
    testTimeout: 120_000,
    fileParallelism: false,
  },
  resolve: {
    alias: [
      {
        find: /^@domain\/(.*)$/,
        replacement: fileURLToPath(new URL("./modernized/legacy-shukka/$1/src/main/index", import.meta.url)),
      },
    ],
  },
});
