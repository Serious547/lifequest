import { execFileSync } from "node:child_process";

const trackedGeneratedFiles = execFileSync(
  "git",
  ["ls-files", "apps/api/src/generated/prisma"],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")
  .filter(Boolean);

if (trackedGeneratedFiles.length > 0) {
  console.error(
    `Prisma 生成目录不得提交，当前仍跟踪 ${trackedGeneratedFiles.length} 个文件：\n${trackedGeneratedFiles.join("\n")}`,
  );
  process.exit(1);
}

console.log("Prisma Client 生成目录未被 Git 跟踪。");
