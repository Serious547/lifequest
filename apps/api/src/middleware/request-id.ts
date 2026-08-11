import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

const SAFE_REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export const isValidRequestId = (value: string): boolean =>
  SAFE_REQUEST_ID.test(value);

export const requestId: RequestHandler = (request, response, next) => {
  const suppliedRequestId = request.get("x-request-id");
  const value =
    suppliedRequestId && isValidRequestId(suppliedRequestId)
      ? suppliedRequestId
      : randomUUID();

  response.locals.requestId = value;
  request.id = value;
  response.setHeader("x-request-id", value);
  next();
};
