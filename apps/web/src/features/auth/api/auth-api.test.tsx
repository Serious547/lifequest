import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { ApiClientError } from "../../../lib/http-client";
import { publicUser } from "../../../test/handlers";
import { server } from "../../../test/server";
import { authApi } from "./auth-api";

describe("authApi", () => {
  it.each([
    ["login", "/api/v1/auth/login"],
    ["register", "/api/v1/auth/register"],
  ] as const)(
    "posts the %s input and returns only the public user",
    async (method, path) => {
      const input = {
        name: "Explorer",
        email: "user@example.com",
        password: "Quest1234!",
      };
      server.use(
        http.post(`*${path}`, async ({ request }) => {
          expect(await request.json()).toEqual(
            method === "login"
              ? { email: input.email, password: input.password }
              : input,
          );
          return HttpResponse.json({ data: { user: publicUser } });
        }),
      );

      const result =
        method === "login"
          ? await authApi.login({
              email: input.email,
              password: input.password,
            })
          : await authApi.register(input);

      expect(result).toEqual(publicUser);
      expect(result).not.toHaveProperty("accessToken");
      expect(result).not.toHaveProperty("refreshToken");
    },
  );

  it("does not recursively refresh when refresh itself returns 401", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/v1/auth/refresh", () => {
        calls += 1;
        return HttpResponse.json(
          {
            error: {
              code: "INVALID_SESSION",
              message: "登录会话无效或已过期",
              details: {},
              requestId: "request_refresh",
            },
          },
          { status: 401 },
        );
      }),
    );

    await expect(authApi.refresh()).rejects.toBeInstanceOf(ApiClientError);
    expect(calls).toBe(1);
  });

  it("preserves INVALID_CREDENTIALS without attempting refresh", async () => {
    let refreshCalls = 0;
    server.use(
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json(
          {
            error: {
              code: "INVALID_CREDENTIALS",
              message: "邮箱或密码不正确",
              details: {},
              requestId: "request_login",
            },
          },
          { status: 401 },
        ),
      ),
      http.post("*/api/v1/auth/refresh", () => {
        refreshCalls += 1;
        return HttpResponse.json(
          {
            error: {
              code: "INVALID_SESSION",
              message: "登录会话无效或已过期",
              details: {},
              requestId: "request_refresh",
            },
          },
          { status: 401 },
        );
      }),
    );

    await expect(
      authApi.login({
        email: "user@example.com",
        password: "Wrong1234!",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      requestId: "request_login",
    });
    expect(refreshCalls).toBe(0);
  });

  it.each(["refresh", "logout"] as const)(
    "rejects a malformed successful %s response",
    async (method) => {
      server.use(
        http.post(`*/api/v1/auth/${method}`, () =>
          HttpResponse.json({ data: { unexpected: true } }),
        ),
      );

      await expect(authApi[method]()).rejects.toThrow();
    },
  );

  it("logs out without requiring a response token or user", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/v1/auth/logout", () => {
        calls += 1;
        return HttpResponse.json({ data: { success: true } });
      }),
    );

    await expect(authApi.logout()).resolves.toBeUndefined();
    expect(calls).toBe(1);
  });
});
