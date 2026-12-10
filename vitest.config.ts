import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    include: ["modernized/**/src/test/**/*.test.ts", "src/**/*.test.ts"],
    environment: "node",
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
