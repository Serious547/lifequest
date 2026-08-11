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
];
