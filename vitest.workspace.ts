import { defineWorkspace } from "vitest/config";

export default defineWorkspace([
  {
    root: "./apps/api",
    test: {
      name: "api",
      environment: "node",
      include: ["tests/**/*.test.ts"]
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
  }
]);
