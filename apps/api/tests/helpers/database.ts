import {
  prisma,
  prismaDatabaseHost,
  prismaDatabasePort,
  prismaDatabaseName
} from "../../src/lib/prisma.js";

export function assertTestDatabaseName(databaseName: string): void {
  if (databaseName !== "lifequest_test") {
    throw new Error("Refusing to clear a non-test database");
  }
}

export function assertTestDatabase(): void {
  if (
    prismaDatabaseHost !== "127.0.0.1" ||
    prismaDatabasePort !== 3307
  ) {
    throw new Error("Refusing to clear a non-test database");
  }

  assertTestDatabaseName(prismaDatabaseName);
}

export async function resetTestDatabase(): Promise<void> {
  assertTestDatabase();

  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
}
