import "dotenv/config";
import { config } from "dotenv";
import { defineConfig, env as prismaEnv } from "prisma/config";

config({ path: new URL("../../.env", import.meta.url), quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: prismaEnv("DATABASE_URL"),
    shadowDatabaseUrl: prismaEnv("SHADOW_DATABASE_URL"),
  },
});
