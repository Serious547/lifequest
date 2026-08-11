import type { Request, RequestHandler } from "express";
import { AppError } from "../errors/app-error.js";
import { verifyAccessToken } from "../features/auth/auth.tokens.js";

const ACCESS_COOKIE = "lq_access";

export interface AuthenticatedRequest extends Request {
  auth: { userId: string };
}

function readCookie(request: Request, name: string): string | undefined {
  const value: unknown = request.cookies?.[name];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

const unauthenticated = (): AppError =>
  new AppError(401, "UNAUTHENTICATED", "请先登录");

export function createAuthenticate(accessSecret: Uint8Array): RequestHandler {
  return async (request, _response, next) => {
    const token = readCookie(request, ACCESS_COOKIE);

    if (!token) {
      next(unauthenticated());
      return;
    }

    try {
      const userId = await verifyAccessToken(token, accessSecret);
      (request as AuthenticatedRequest).auth = { userId };
      next();
    } catch {
      next(unauthenticated());
    }
  };
}
