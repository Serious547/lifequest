import type { RequestHandler } from "express";
import pino, { type DestinationStream } from "pino";
import { pinoHttp } from "pino-http";
import { env } from "../config/env.js";

const sensitivePaths = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.body.password",
  "req.body.accessToken",
  "req.body.refreshToken",
  'res.headers["set-cookie"]',
];

export function createRequestLogger(
  stream?: DestinationStream,
): RequestHandler {
  const logger = pino(
    {
      base: undefined,
      level: env.NODE_ENV === "test" && !stream ? "silent" : "info",
      redact: { paths: sensitivePaths, remove: true },
    },
    stream,
  );

  return pinoHttp({
    logger,
    serializers: {
      req(request) {
        return {
          id: request.id,
          method: request.method,
          path: request.url?.split("?", 1)[0],
          remoteAddress: request.remoteAddress,
        };
      },
      res(response) {
        return { statusCode: response.statusCode };
      },
    },
  });
}
