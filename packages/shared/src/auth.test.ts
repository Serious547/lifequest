import { describe, expect, it } from "vitest";
import { apiErrorSchema } from "./api.js";
import { registerInputSchema } from "./auth.js";

describe("registerInputSchema", () => {
  it("normalizes email and accepts a valid account", () => {
    const result = registerInputSchema.parse({
      name: "Explorer",
      email: "  USER@Example.COM ",
      password: "Quest1234!",
    });

    expect(result.email).toBe("user@example.com");
  });

  it("rejects a weak password", () => {
    const result = registerInputSchema.safeParse({
      name: "Explorer",
      email: "user@example.com",
      password: "12345678",
    });

    expect(result.success).toBe(false);
  });
});

describe("apiErrorSchema", () => {
  it("defaults omitted error details to an empty object", () => {
    const result = apiErrorSchema.parse({
      error: {
        code: "VALIDATION_ERROR",
        message: "请求参数无效",
        requestId: "req_123",
      },
    });

    expect(result.error.details).toEqual({});
  });

  it("rejects an unsupported error code", () => {
    const result = apiErrorSchema.safeParse({
      error: {
        code: "UNKNOWN_ERROR",
        message: "未知错误",
        requestId: "req_123",
      },
    });

    expect(result.success).toBe(false);
  });

  it("rejects an error envelope without a request ID", () => {
    const result = apiErrorSchema.safeParse({
      error: {
        code: "NOT_FOUND",
        message: "资源不存在",
      },
    });

    expect(result.success).toBe(false);
  });
});
