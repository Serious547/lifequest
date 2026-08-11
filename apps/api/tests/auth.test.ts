import { Writable } from "node:stream";
import { SignJWT } from "jose";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";
import { isValidRequestId } from "../src/middleware/request-id.js";
import { resetTestDatabase } from "./helpers/database.js";

const validRegistration = {
  name: "Explorer",
  email: "user@example.com",
  password: "Quest1234!",
};

function setCookies(response: request.Response): string[] {
  const header = response.headers["set-cookie"];

  if (Array.isArray(header)) {
    return header;
  }

  return typeof header === "string" ? [header] : [];
}

function cookiePair(cookies: string[], name: string): string {
  const cookie = cookies.find((candidate) => candidate.startsWith(`${name}=`));

  if (!cookie) {
    throw new Error(`Missing ${name} cookie`);
  }

  return cookie.split(";", 1)[0]!;
}

function expectStableError(
  response: request.Response,
  status: number,
  code: string,
): void {
  expect(response.status).toBe(status);
  expect(response.body).toEqual({
    error: {
      code,
      message: expect.any(String),
      details: expect.any(Object),
      requestId: expect.any(String),
    },
  });
  expect(response.headers["x-request-id"]).toBe(response.body.error.requestId);
}

beforeEach(resetTestDatabase);

afterAll(async () => {
  await prisma.$disconnect();
});

describe("authentication REST API", () => {
  it("registers a public user and stores both tokens only in hardened cookies", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/register")
      .send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      data: {
        user: {
          id: expect.any(String),
          name: "Explorer",
          email: "user@example.com",
          avatarUrl: null,
          level: 1,
          totalXp: 0,
        },
      },
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /password|accessToken|refreshToken|Quest1234!/i,
    );

    const cookies = setCookies(response);
    expect(cookies).toHaveLength(2);
    for (const cookie of cookies) {
      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("SameSite=Lax");
      expect(cookie).toContain("Path=/");
    }
    expect(cookies.find((cookie) => cookie.startsWith("lq_access="))).toContain(
      "Max-Age=900",
    );
    expect(
      cookies.find((cookie) => cookie.startsWith("lq_refresh=")),
    ).toContain("Max-Age=2592000");
  });

  it("logs in with valid credentials without returning tokens in JSON", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send(validRegistration);

    const response = await request(app).post("/api/v1/auth/login").send({
      email: " USER@example.com ",
      password: validRegistration.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe("user@example.com");
    expect(response.body.data).not.toHaveProperty("accessToken");
    expect(response.body.data).not.toHaveProperty("refreshToken");
    expect(setCookies(response)).toHaveLength(2);
  });

  it("maps a duplicate email to a stable conflict error", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send(validRegistration);

    const response = await request(app)
      .post("/api/v1/auth/register")
      .send(validRegistration);

    expectStableError(response, 409, "EMAIL_ALREADY_EXISTS");
  });

  it("returns a sanitized validation error for invalid input", async () => {
    const exposedPassword = "short-secret-value";
    const response = await request(createApp())
      .post("/api/v1/auth/register")
      .send({ name: "", email: "not-an-email", password: exposedPassword });

    expectStableError(response, 400, "VALIDATION_ERROR");
    expect(JSON.stringify(response.body)).not.toContain(exposedPassword);
    expect(response.body.error.details).toHaveProperty("fields");
  });

  it("returns one stable error for a wrong password or an unknown email", async () => {
    const app = createApp();
    await request(app).post("/api/v1/auth/register").send(validRegistration);

    for (const input of [
      { email: validRegistration.email, password: "Wrong1234!" },
      { email: "unknown@example.com", password: validRegistration.password },
    ]) {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send(input);
      expectStableError(response, 401, "INVALID_CREDENTIALS");
    }
  });

  it("returns the current user only when a valid access cookie is present", async () => {
    const agent = request.agent(createApp());
    await agent.post("/api/v1/auth/register").send(validRegistration);

    const response = await agent.get("/api/v1/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({
      name: "Explorer",
      email: "user@example.com",
    });
    expect(response.body.data.user).not.toHaveProperty("passwordHash");
  });

  it("does not accept an access token from the authorization header", async () => {
    const registration = await request(createApp())
      .post("/api/v1/auth/register")
      .send(validRegistration);
    const accessCookie = cookiePair(setCookies(registration), "lq_access");
    const rawAccessToken = accessCookie.slice("lq_access=".length);

    const response = await request(createApp())
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${rawAccessToken}`);

    expectStableError(response, 401, "UNAUTHENTICATED");
  });

  it("uses the same unauthenticated error for missing, invalid, and expired access cookies", async () => {
    const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
    const expiredToken = await new SignJWT({ sub: "user_test" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(1)
      .setExpirationTime(2)
      .sign(secret);

    for (const cookie of [
      undefined,
      "lq_access=invalid",
      `lq_access=${expiredToken}`,
    ]) {
      let operation = request(createApp()).get("/api/v1/auth/me");
      if (cookie) {
        operation = operation.set("Cookie", cookie);
      }

      const response = await operation;
      expectStableError(response, 401, "UNAUTHENTICATED");
    }
  });

  it("rotates refresh tokens and rejects reuse of the old cookie", async () => {
    const app = createApp();
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .send(validRegistration);
    const oldRefreshCookie = cookiePair(setCookies(registration), "lq_refresh");

    const refreshed = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", oldRefreshCookie);

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.user.email).toBe("user@example.com");
    expect(JSON.stringify(refreshed.body)).not.toMatch(
      /accessToken|refreshToken/,
    );
    expect(cookiePair(setCookies(refreshed), "lq_refresh")).not.toBe(
      oldRefreshCookie,
    );

    const reused = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", oldRefreshCookie);
    expectStableError(reused, 401, "INVALID_SESSION");
  });

  it("returns the same session error for a missing or unknown refresh cookie", async () => {
    for (const cookie of [undefined, "lq_refresh=unknown-token"]) {
      let operation = request(createApp()).post("/api/v1/auth/refresh");
      if (cookie) {
        operation = operation.set("Cookie", cookie);
      }

      const response = await operation;
      expectStableError(response, 401, "INVALID_SESSION");
    }
  });

  it("revokes the session and clears both cookies on logout", async () => {
    const agent = request.agent(createApp());
    await agent.post("/api/v1/auth/register").send(validRegistration);

    const response = await agent.post("/api/v1/auth/logout");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { success: true } });
    const cookies = setCookies(response);
    expect(cookies).toHaveLength(2);
    expect(cookies.every((cookie) => cookie.includes("Max-Age=0"))).toBe(true);

    const refreshAfterLogout = await agent.post("/api/v1/auth/refresh");
    expectStableError(refreshAfterLogout, 401, "INVALID_SESSION");
  });

  it("keeps logout idempotent when the refresh cookie is missing or invalid", async () => {
    for (const cookie of [undefined, "lq_refresh=invalid-token"]) {
      let operation = request(createApp()).post("/api/v1/auth/logout");
      if (cookie) {
        operation = operation.set("Cookie", cookie);
      }

      const response = await operation;
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: { success: true } });
      expect(setCookies(response)).toHaveLength(2);
    }
  });
});

describe("API security middleware", () => {
  it.each([
    "safe\nforged-log-line",
    "safe\rforged-header",
    "safe\trequest",
    "safe\u001bescape",
  ])("rejects request IDs containing control characters", (value) => {
    expect(isValidRequestId(value)).toBe(false);
  });

  it("returns a stable 404 with the accepted request ID", async () => {
    const response = await request(createApp())
      .get("/api/v1/unknown")
      .set("x-request-id", "learning-request_123");

    expectStableError(response, 404, "NOT_FOUND");
    expect(response.body.error.requestId).toBe("learning-request_123");
  });

  it("replaces an unsafe overlong request ID", async () => {
    const unsafeRequestId = "x".repeat(300);
    const response = await request(createApp())
      .get("/api/v1/unknown")
      .set("x-request-id", unsafeRequestId);

    expectStableError(response, 404, "NOT_FOUND");
    expect(response.body.error.requestId).not.toBe(unsafeRequestId);
    expect(response.body.error.requestId.length).toBeLessThanOrEqual(128);
  });

  it("wraps a body larger than 32kb in the common error contract", async () => {
    const response = await request(createApp())
      .post("/api/v1/auth/register")
      .send({ ...validRegistration, name: "x".repeat(33 * 1024) });

    expectStableError(response, 413, "VALIDATION_ERROR");
  });

  it("returns a common 429 response after the authentication limit is reached", async () => {
    const app = createApp();

    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "invalid", password: "" });
      expect(response.status).toBe(400);
    }

    const limited = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "invalid", password: "" });

    expectStableError(limited, 429, "RATE_LIMITED");

    const me = await request(app).get("/api/v1/auth/me");
    expectStableError(me, 401, "UNAUTHENTICATED");

    const logout = await request(app).post("/api/v1/auth/logout");
    expect(logout.status).toBe(200);
    expect(setCookies(logout)).toHaveLength(2);
    expect(
      setCookies(logout).every((cookie) => cookie.includes("Max-Age=0")),
    ).toBe(true);
  });

  it("applies explicit credentialed CORS and Helmet headers", async () => {
    const response = await request(createApp())
      .get("/api/v1/health")
      .set("Origin", env.WEB_ORIGIN);

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      env.WEB_ORIGIN,
    );
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("never writes credentials, cookies, passwords, or tokens to request logs", async () => {
    let output = "";
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });
    const secrets = [
      "authorization-super-secret",
      "cookie-super-secret",
      "Password1!password-super-secret",
      "access-token-super-secret",
      "refresh-token-super-secret",
      "url-token-super-secret",
    ];
    const app = createApp({ loggerStream: stream });

    const response = await request(app)
      .post(`/api/v1/auth/register?accessToken=${secrets[5]}`)
      .set("Authorization", `Bearer ${secrets[0]}`)
      .set("Cookie", `lq_refresh=${secrets[1]}`)
      .send({
        name: "Explorer",
        email: "logger@example.com",
        password: secrets[2],
        accessToken: secrets[3],
        refreshToken: secrets[4],
      });
    await new Promise<void>((resolve) => setImmediate(resolve));

    expect(response.status).toBe(201);
    expect(output).toContain(response.headers["x-request-id"]);
    const responseTokens = setCookies(response).map((cookie) =>
      cookie.slice(cookie.indexOf("=") + 1, cookie.indexOf(";")),
    );
    expect(responseTokens).toHaveLength(2);
    for (const secret of secrets) {
      expect(output).not.toContain(secret);
    }
    for (const token of responseTokens) {
      expect(output).not.toContain(token);
    }
    expect(output).not.toMatch(/set-cookie/i);
  });
});
