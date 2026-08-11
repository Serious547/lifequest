import { config } from "dotenv";

const testEnvPath = new URL("../../../.env.test", import.meta.url);
const result = config({ path: testEnvPath, override: true, quiet: true });

if (result.error) {
  throw new Error(
    "Missing .env.test; copy .env.test.example and provide test-only secrets",
    { cause: result.error },
  );
}

const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
const databaseName = databaseUrl.pathname.slice(1);

if (
  databaseUrl.hostname !== "127.0.0.1" ||
  databaseUrl.port !== "3307" ||
  databaseName !== "lifequest_test"
) {
  throw new Error(
    "Refusing to run API tests outside 127.0.0.1:3307/lifequest_test",
  );
}
