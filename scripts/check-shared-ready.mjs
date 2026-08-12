import { access, readdir } from "node:fs/promises";

const requiredFiles = [
  new URL("../packages/shared/dist/index.js", import.meta.url),
  new URL("../packages/shared/dist/index.d.ts", import.meta.url),
];

try {
  await Promise.all(requiredFiles.map((file) => access(file)));
  const outputFiles = await readdir(
    new URL("../packages/shared/dist/", import.meta.url),
  );
  const testArtifacts = outputFiles.filter((file) => file.includes(".test."));
  if (testArtifacts.length > 0) {
    throw new Error(`生产构建包含测试文件：${testArtifacts.join(", ")}`);
  }
  console.log("共享包构建产物已准备完成。");
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : "共享包尚未构建；干净安装后必须生成 packages/shared/dist。",
  );
  process.exitCode = 1;
}
