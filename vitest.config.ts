import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        root: "./apps/api",
        test: {
          name: "api",
          environment: "node",
          fileParallelism: false,
          include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
          setupFiles: ["./tests/setup.ts"]
        }
      },
      {
        root: "./apps/web",
        test: {
          name: "web",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test/setup.ts"]
        }
      },
      {
        root: "./packages/shared",
        test: {
          name: "shared",
          environment: "node",
          include: ["src/**/*.test.ts"]
        }
      }
    ]
  }
});
