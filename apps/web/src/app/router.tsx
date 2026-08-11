import { createBrowserRouter, Navigate } from "react-router";
import type { RouteObject } from "react-router";
import { ProtectedAppLayout } from "@/components/layout/protected-app-layout";
import { LoginPage } from "@/features/auth/pages/login";
import { RegisterPage } from "@/features/auth/pages/register";
import { DashboardPage } from "@/pages/dashboard";
import { NotFoundPage } from "@/pages/not-found";

export const routes: RouteObject[] = [
  { path: "/", element: <Navigate replace to="/app" /> },
  { path: "/login", Component: LoginPage },
  { path: "/register", Component: RegisterPage },
  {
    path: "/app",
    Component: ProtectedAppLayout,
    children: [{ index: true, Component: DashboardPage }],
  },
  { path: "*", Component: NotFoundPage },
];

export const router = createBrowserRouter(routes);
