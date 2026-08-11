import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/app-error.js";
import { AuthError } from "../features/auth/auth.types.js";

function validationDetails(error: ZodError): Record<string, unknown> {
  const fields: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const field = issue.path.join(".") || "_root";
    fields[field] = [...(fields[field] ?? []), issue.message];
  }

  return { fields };
}

function requestId(response: Parameters<ErrorRequestHandler>[2]): string {
  const value: unknown = response.locals.requestId;
  return typeof value === "string" ? value : "unknown";
}

export const notFound: RequestHandler = (_request, _response, next) => {
  next(new AppError(404, "NOT_FOUND", "请求的资源不存在"));
};

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next
) => {
  let appError: AppError;

  if (error instanceof AppError) {
    appError = error;
  } else if (error instanceof ZodError) {
    appError = new AppError(
      400,
      "VALIDATION_ERROR",
      "请求参数不正确",
      validationDetails(error)
    );
  } else if (error instanceof AuthError) {
    const status = error.code === "EMAIL_ALREADY_EXISTS" ? 409 : 401;
    appError = new AppError(status, error.code, error.message);
  } else if (
    error instanceof Error &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    appError = new AppError(
      413,
      "VALIDATION_ERROR",
      "请求正文不能超过 32kb"
    );
  } else if (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400
  ) {
    appError = new AppError(400, "VALIDATION_ERROR", "请求正文不是有效的 JSON");
  } else {
    appError = new AppError(500, "INTERNAL_ERROR", "服务器暂时无法处理请求");
  }

  response.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      details: appError.details,
      requestId: requestId(response)
    }
  });
};
