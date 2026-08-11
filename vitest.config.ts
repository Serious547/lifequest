import { defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        root: "./apps/api",
        test: {
          name: "api",
          environment: "node",
          fileParallelism: false,
          include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
          setupFiles: ["./tests/setup.ts"],
        },
      },
      {
        root: "./apps/web",
        resolve: {
          alias: {
            "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)),
          },
        },
        test: {
          name: "web",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test/setup.ts"],
        },
      },
      {
        root: "./packages/shared",
        test: {
          name: "shared",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
    ],
  },
});
