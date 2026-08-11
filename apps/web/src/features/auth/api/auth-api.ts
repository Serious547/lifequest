import {
  publicUserSchema,
  type LoginInput,
  type PublicUser,
  type RegisterInput,
} from "@lifequest/shared";
import { z } from "zod";
import {
  httpClient,
  type HttpClientOptions,
} from "../../../lib/http-client";

const userResponseSchema = z.object({
  data: z.object({ user: publicUserSchema }),
});
const logoutResponseSchema = z.object({
  data: z.object({ success: z.literal(true) }),
});

export const authKeys = {
  currentUser: ["auth", "current-user"] as const,
};

async function userRequest(
  path: string,
  init?: RequestInit,
  options?: HttpClientOptions,
): Promise<PublicUser> {
  const response = await httpClient<unknown>(path, init, options);
  return userResponseSchema.parse(response).data.user;
}

export const authApi = {
  me: () => userRequest("/auth/me"),
  login: (input: LoginInput) =>
    userRequest(
      "/auth/login",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      { skipRefresh: true },
    ),
  register: (input: RegisterInput) =>
    userRequest(
      "/auth/register",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      { skipRefresh: true },
    ),
  refresh: () =>
    httpClient<unknown>(
      "/auth/refresh",
      { method: "POST" },
      { skipRefresh: true },
    ).then((response) => {
      userResponseSchema.parse(response);
    }),
  logout: () =>
    httpClient<unknown>(
      "/auth/logout",
      { method: "POST" },
      { skipRefresh: true },
    ).then((response) => {
      logoutResponseSchema.parse(response);
    }),
};
