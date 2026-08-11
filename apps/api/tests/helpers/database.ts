import {
  prisma,
  prismaDatabaseName
} from "../../src/lib/prisma.js";

export function assertTestDatabaseName(databaseName: string): void {
  if (!databaseName.endsWith("_test")) {
    throw new Error("Refusing to clear a non-test database");
  }
}

export function assertTestDatabase(): void {
  assertTestDatabaseName(prismaDatabaseName);
}

export async function resetTestDatabase(): Promise<void> {
  assertTestDatabase();

  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
}
