import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { DestinationStream } from "pino";
import { env } from "./config/env.js";
import { AuthController } from "./features/auth/auth.controller.js";
import { createAuthRouter } from "./features/auth/auth.routes.js";
import { AuthService } from "./features/auth/auth.service.js";
import { prisma } from "./lib/prisma.js";
import { createAuthRateLimit } from "./middleware/auth-rate-limit.js";
import { createAuthenticate } from "./middleware/authenticate.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { requestId } from "./middleware/request-id.js";
import { createRequestLogger } from "./middleware/request-logger.js";

export interface CreateAppOptions {
  loggerStream?: DestinationStream;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const accessSecret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  const authService = new AuthService(prisma, accessSecret);
  const authController = new AuthController(authService);

  app.use(requestId);
  app.use(createRequestLogger(options.loggerStream));
  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
      methods: ["GET", "POST", "OPTIONS"],
    }),
  );
  app.use(express.json({ limit: "32kb" }));
  app.use(cookieParser());
  app.get("/api/v1/health", (_request, response) => {
    response.json({ data: { status: "ok" } });
  });
  app.use(
    "/api/v1/auth",
    createAuthRouter(
      authController,
      createAuthenticate(accessSecret),
      createAuthRateLimit(),
    ),
  );
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
