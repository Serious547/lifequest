import { compare } from "bcrypt";
import { decodeProtectedHeader, jwtVerify, SignJWT } from "jose";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma, prismaDatabaseName } from "../../lib/prisma.js";
import { AuthService } from "./auth.service.js";
import {
  createRefreshToken,
  hashRefreshToken,
  signAccessToken,
  verifyAccessToken,
} from "./auth.tokens.js";

const validRegistration = {
  name: "Explorer",
  email: "user@example.com",
  password: "Quest1234!",
};
const validLogin = {
  email: validRegistration.email,
  password: validRegistration.password,
};
const metadata = { userAgent: "Vitest", ipAddress: "127.0.0.1" };
const accessSecret = new TextEncoder().encode(
  "test-secret-with-at-least-32-characters",
);
const fixedNow = new Date("2026-08-10T00:00:00.000Z");
let service: AuthService;

async function resetAuthTables(): Promise<void> {
  if (!prismaDatabaseName.endsWith("_test")) {
    throw new Error("Refusing to clear a non-test database");
  }

  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
}

beforeEach(async () => {
  await resetAuthTables();
  service = new AuthService(prisma, accessSecret, () => fixedNow);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("AuthService", () => {
  it("registers a public user, hashes the password, and creates a 30-day session", async () => {
    const result = await service.register(validRegistration, metadata);

    expect(result.user).toEqual({
      id: expect.any(String),
      name: "Explorer",
      email: "user@example.com",
      avatarUrl: null,
      level: 1,
      totalXp: 0,
    });
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(result.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: validRegistration.email },
    });
    expect(user.passwordHash).not.toBe(validRegistration.password);
    expect(await compare(validRegistration.password, user.passwordHash)).toBe(
      true,
    );

    const session = await prisma.authSession.findFirstOrThrow();
    expect(session).toMatchObject({
      userId: user.id,
      userAgent: metadata.userAgent,
      ipAddress: metadata.ipAddress,
      revokedAt: null,
      expiresAt: new Date("2026-09-09T00:00:00.000Z"),
    });
    expect(session.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(session.refreshTokenHash).not.toBe(result.refreshToken);
  });

  it("signs a 15-minute HS256 access token with only standard time and subject claims", async () => {
    const result = await service.register(validRegistration, metadata);

    const verified = await jwtVerify(result.accessToken, accessSecret, {
      algorithms: ["HS256"],
      currentDate: fixedNow,
    });
    expect(decodeProtectedHeader(result.accessToken)).toEqual({ alg: "HS256" });
    expect(Object.keys(verified.payload).sort()).toEqual(["exp", "iat", "sub"]);
    expect(verified.payload.sub).toBe(result.user.id);
    expect(verified.payload.exp! - verified.payload.iat!).toBe(15 * 60);
  });

  it("rejects a duplicate email with a stable domain error", async () => {
    await service.register(validRegistration, metadata);

    await expect(
      service.register(validRegistration, metadata),
    ).rejects.toMatchObject({ code: "EMAIL_ALREADY_EXISTS" });
  });

  it("does not report a refresh-token uniqueness conflict as a duplicate email", async () => {
    const fixedRefreshToken = "fixed-refresh-token";
    const existingUser = await prisma.user.create({
      data: {
        name: "Existing",
        email: "existing@example.com",
        passwordHash: "hash",
      },
    });
    await prisma.authSession.create({
      data: {
        userId: existingUser.id,
        refreshTokenHash: hashRefreshToken(fixedRefreshToken),
        expiresAt: new Date("2026-09-09T00:00:00.000Z"),
      },
    });
    const collisionService = new AuthService(
      prisma,
      accessSecret,
      () => fixedNow,
      () => fixedRefreshToken,
    );

    await expect(
      collisionService.register(
        {
          ...validRegistration,
          email: "new-user@example.com",
        },
        metadata,
      ),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("logs in with the correct password and creates another session", async () => {
    await service.register(validRegistration, metadata);

    const result = await service.login(validLogin, metadata);

    expect(result.user.email).toBe(validRegistration.email);
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(await prisma.authSession.count()).toBe(2);
  });

  it.each([
    { email: validRegistration.email, password: "Wrong1234!" },
    { email: "unknown@example.com", password: validRegistration.password },
  ])("returns the same error for invalid credentials", async (input) => {
    await service.register(validRegistration, metadata);

    await expect(service.login(input, metadata)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
  });

  it("rejects a password that only differs after bcrypt's 72-byte boundary", async () => {
    const passwordAtBcryptLimit = `Aa1!${"x".repeat(68)}`;
    await service.register(
      { ...validRegistration, password: passwordAtBcryptLimit },
      metadata,
    );

    await expect(
      service.login(
        {
          email: validRegistration.email,
          password: `${passwordAtBcryptLimit}different-suffix`,
        },
        metadata,
      ),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  });

  it("rotates a refresh token atomically and rejects reuse of the old token", async () => {
    const first = await service.register(validRegistration, metadata);

    const second = await service.refresh(first.refreshToken, metadata);

    expect(second.refreshToken).not.toBe(first.refreshToken);
    await expect(
      service.refresh(first.refreshToken, metadata),
    ).rejects.toMatchObject({ code: "INVALID_SESSION" });

    const sessions = await prisma.authSession.findMany({
      orderBy: { createdAt: "asc" },
    });
    expect(sessions).toHaveLength(2);
    expect(
      sessions.filter((session) => session.revokedAt !== null),
    ).toHaveLength(1);
  });

  it("allows only one winner when the same refresh token is used concurrently", async () => {
    const first = await service.register(validRegistration, metadata);

    const attempts = await Promise.allSettled([
      service.refresh(first.refreshToken, metadata),
      service.refresh(first.refreshToken, metadata),
    ]);

    expect(
      attempts.filter((attempt) => attempt.status === "fulfilled"),
    ).toHaveLength(1);
    const rejected = attempts.find((attempt) => attempt.status === "rejected");
    expect(rejected).toMatchObject({
      status: "rejected",
      reason: { code: "INVALID_SESSION" },
    });
    expect(await prisma.authSession.count()).toBe(2);
  });

  it("rejects an expired refresh session without rotating it", async () => {
    const result = await service.register(validRegistration, metadata);
    const afterExpiry = new AuthService(
      prisma,
      accessSecret,
      () => new Date("2026-09-09T00:00:00.001Z"),
    );

    await expect(
      afterExpiry.refresh(result.refreshToken, metadata),
    ).rejects.toMatchObject({ code: "INVALID_SESSION" });
    expect(await prisma.authSession.count()).toBe(1);
  });

  it("rejects unknown refresh tokens with the same session error", async () => {
    await expect(
      service.refresh("an-unknown-refresh-token", metadata),
    ).rejects.toMatchObject({ code: "INVALID_SESSION" });
  });

  it("revokes a session on logout and rejects later refresh", async () => {
    const result = await service.register(validRegistration, metadata);

    await service.logout(result.refreshToken);

    await expect(
      service.refresh(result.refreshToken, metadata),
    ).rejects.toMatchObject({ code: "INVALID_SESSION" });
  });

  it("uses the current time when no clock is injected", async () => {
    const beforeRegistration = Date.now();
    const defaultClockService = new AuthService(prisma, accessSecret);

    await defaultClockService.register(validRegistration, metadata);

    const session = await prisma.authSession.findFirstOrThrow();
    const expectedTtl = 30 * 24 * 60 * 60 * 1000;
    expect(session.expiresAt.getTime()).toBeGreaterThanOrEqual(
      beforeRegistration + expectedTtl,
    );
    expect(session.expiresAt.getTime()).toBeLessThanOrEqual(
      Date.now() + expectedTtl,
    );
  });
});

describe("auth tokens", () => {
  it("creates distinct 32-byte base64url refresh tokens", () => {
    const first = createRefreshToken();
    const second = createRefreshToken();

    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(second).not.toBe(first);
  });

  it("hashes refresh tokens with SHA-256", () => {
    expect(hashRefreshToken("known-token")).toBe(
      "49e2e40e591e61357758299c8cee170fb9fa7da160ec8acf110a4a409d905aaf",
    );
  });

  it("signs and verifies an access token subject", async () => {
    const token = await signAccessToken("user_test", accessSecret);

    await expect(verifyAccessToken(token, accessSecret)).resolves.toBe(
      "user_test",
    );
  });

  it("rejects an access token without a subject", async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(accessSecret);

    await expect(verifyAccessToken(token, accessSecret)).rejects.toThrow(
      "Missing token subject",
    );
  });
});
