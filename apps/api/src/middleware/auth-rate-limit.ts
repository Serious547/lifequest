import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { AppError } from "../errors/app-error.js";

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_REQUEST_LIMIT = 20;

export function createAuthRateLimit(): RequestHandler {
  return rateLimit({
    windowMs: AUTH_WINDOW_MS,
    limit: AUTH_REQUEST_LIMIT,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler(_request, _response, next) {
      next(
        new AppError(
          429,
          "RATE_LIMITED",
          "请求过于频繁，请稍后再试"
        )
      );
    }
  });
}
