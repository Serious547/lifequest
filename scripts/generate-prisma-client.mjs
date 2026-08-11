import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const exampleEnv = parseEnv(readFileSync(".env.example", "utf8"));
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

execFileSync(npmCommand, ["run", "db:generate", "-w", "apps/api"], {
  env: { ...exampleEnv, ...process.env },
  stdio: "inherit",
});
