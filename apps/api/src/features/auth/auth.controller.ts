import { loginInputSchema, registerInputSchema } from "@lifequest/shared";
import type { CookieOptions, Request, RequestHandler, Response } from "express";
import { env } from "../../config/env.js";
import { AppError } from "../../errors/app-error.js";
import type { AuthenticatedRequest } from "../../middleware/authenticate.js";
import type { AuthService } from "./auth.service.js";

const ACCESS_COOKIE = "lq_access";
const REFRESH_COOKIE = "lq_refresh";
const baseCookie: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};
const accessCookie: CookieOptions = {
  ...baseCookie,
  maxAge: 15 * 60 * 1000,
};
const refreshCookie: CookieOptions = {
  ...baseCookie,
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

function readCookie(request: Request, name: string): string | undefined {
  const value: unknown = request.cookies?.[name];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function sessionMetadata(request: Request): {
  userAgent?: string;
  ipAddress?: string;
} {
  const userAgent = request.get("user-agent")?.slice(0, 255);
  const ipAddress = request.ip?.slice(0, 45);

  return {
    ...(userAgent ? { userAgent } : {}),
    ...(ipAddress ? { ipAddress } : {}),
  };
}

function setAuthCookies(
  response: Response,
  accessToken: string,
  refreshToken: string,
): void {
  response.cookie(ACCESS_COOKIE, accessToken, accessCookie);
  response.cookie(REFRESH_COOKIE, refreshToken, refreshCookie);
}

function clearAuthCookies(response: Response): void {
  response.cookie(ACCESS_COOKIE, "", { ...baseCookie, maxAge: 0 });
  response.cookie(REFRESH_COOKIE, "", { ...baseCookie, maxAge: 0 });
}

export class AuthController {
  constructor(private readonly service: AuthService) {}

  readonly register: RequestHandler = async (request, response) => {
    const input = registerInputSchema.parse(request.body);
    const result = await this.service.register(input, sessionMetadata(request));

    setAuthCookies(response, result.accessToken, result.refreshToken);
    response.status(201).json({ data: { user: result.user } });
  };

  readonly login: RequestHandler = async (request, response) => {
    const input = loginInputSchema.parse(request.body);
    const result = await this.service.login(input, sessionMetadata(request));

    setAuthCookies(response, result.accessToken, result.refreshToken);
    response.json({ data: { user: result.user } });
  };

  readonly refresh: RequestHandler = async (request, response) => {
    const token = readCookie(request, REFRESH_COOKIE);

    if (!token) {
      throw new AppError(401, "INVALID_SESSION", "登录会话无效或已过期");
    }

    const result = await this.service.refresh(token, sessionMetadata(request));
    setAuthCookies(response, result.accessToken, result.refreshToken);
    response.json({ data: { user: result.user } });
  };

  readonly logout: RequestHandler = async (request, response) => {
    const token = readCookie(request, REFRESH_COOKIE);

    if (token) {
      await this.service.logout(token);
    }

    clearAuthCookies(response);
    response.json({ data: { success: true } });
  };

  readonly me: RequestHandler = async (request, response) => {
    const authenticatedRequest = request as AuthenticatedRequest;
    const user = await this.service.getCurrentUser(
      authenticatedRequest.auth.userId,
    );

    if (!user) {
      throw new AppError(401, "UNAUTHENTICATED", "请先登录");
    }

    response.json({ data: { user } });
  };
}
