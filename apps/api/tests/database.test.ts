import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import {
  assertTestDatabase,
  assertTestDatabaseName,
  resetTestDatabase,
} from "./helpers/database.js";

beforeAll(assertTestDatabase);
afterEach(resetTestDatabase);
afterAll(() => prisma.$disconnect());

describe("User persistence", () => {
  it("enforces normalized email uniqueness", async () => {
    const data = {
      name: "Explorer",
      email: "user@example.com",
      passwordHash: "hash",
    };

    await prisma.user.create({ data });

    await expect(prisma.user.create({ data })).rejects.toMatchObject({
      code: "P2002",
    });
  });
});

describe("Auth session persistence", () => {
  it("enforces refresh token hash uniqueness", async () => {
    const user = await prisma.user.create({
      data: {
        name: "Explorer",
        email: "session@example.com",
        passwordHash: "hash",
      },
    });
    const data = {
      userId: user.id,
      refreshTokenHash: "a".repeat(64),
      expiresAt: new Date("2030-01-01T00:00:00.000Z"),
    };

    await prisma.authSession.create({ data });

    await expect(prisma.authSession.create({ data })).rejects.toMatchObject({
      code: "P2002",
    });
  });
});

describe("Database test cleanup", () => {
  it("refuses to clear a database without the _test suffix", async () => {
    expect(() => assertTestDatabaseName("lifequest")).toThrow(
      "Refusing to clear a non-test database",
    );
  });

  it("refuses to clear any test database other than lifequest_test", () => {
    expect(() => assertTestDatabaseName("another_test")).toThrow(
      "Refusing to clear a non-test database",
    );
  });
});
