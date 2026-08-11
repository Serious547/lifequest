import { Router, type RequestHandler } from "express";
import type { AuthController } from "./auth.controller.js";

export function createAuthRouter(
  controller: AuthController,
  authenticate: RequestHandler,
  rateLimit: RequestHandler,
): Router {
  const router = Router();

  router.post("/register", rateLimit, controller.register);
  router.post("/login", rateLimit, controller.login);
  router.post("/refresh", rateLimit, controller.refresh);
  router.post("/logout", controller.logout);
  router.get("/me", authenticate, controller.me);

  return router;
}
