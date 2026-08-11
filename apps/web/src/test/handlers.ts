import type { PublicUser } from "@lifequest/shared";
import { http, HttpResponse } from "msw";

export const publicUser: PublicUser = {
  id: "user_test",
  name: "Explorer",
  email: "user@example.com",
  avatarUrl: null,
  level: 1,
  totalXp: 0,
};

export const handlers = [
  http.get("*/api/v1/auth/me", () =>
    HttpResponse.json({ data: { user: publicUser } }),
  ),
  http.post("*/api/v1/auth/refresh", () =>
    HttpResponse.json(
      {
        error: {
          code: "INVALID_SESSION",
          message: "登录会话已失效。",
          details: {},
          requestId: "request-refresh",
        },
      },
      { status: 401 },
    ),
  ),
];
