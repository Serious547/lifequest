import { http, HttpResponse } from "msw";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "../test/render";
import { publicUser } from "../test/handlers";
import { server } from "../test/server";

describe("应用路由", () => {
  it("把未登录访客从 /app 重定向到登录页", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(
          {
            error: {
              code: "UNAUTHENTICATED",
              message: "请先登录。",
              details: {},
              requestId: "request-me",
            },
          },
          { status: 401 },
        ),
      ),
    );

    renderApp("/app");
    expect(
      await screen.findByRole("heading", { name: "登录 LifeQuest" }),
    ).toBeInTheDocument();
  });

  it("已登录访问认证页时重定向到应用", async () => {
    renderApp("/login");
    expect(
      await screen.findByRole("heading", { name: "今日任务" }),
    ).toBeInTheDocument();
  });

  it("认证页无法确认会话时显示可恢复错误而不是登录表单", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "private upstream detail",
              details: {},
              requestId: "request-me",
            },
          },
          { status: 503 },
        ),
      ),
    );

    renderApp("/login");
    expect(
      await screen.findByRole("heading", { name: "无法确认登录状态" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "重新连接" })).toBeEnabled();
    expect(screen.queryByLabelText("邮箱")).not.toBeInTheDocument();
    expect(screen.queryByText(/private upstream/i)).not.toBeInTheDocument();
  });

  it("退出登录后清除会话视图并回到登录页", async () => {
    const user = userEvent.setup();
    let loggedOut = false;
    server.use(
      http.get("*/api/v1/auth/me", () =>
        loggedOut
          ? HttpResponse.json(
              {
                error: {
                  code: "UNAUTHENTICATED",
                  message: "请先登录。",
                  details: {},
                  requestId: "request-me",
                },
              },
              { status: 401 },
            )
          : HttpResponse.json({ data: { user: publicUser } }),
      ),
      http.post("*/api/v1/auth/logout", () => {
        loggedOut = true;
        return HttpResponse.json({ data: { success: true } });
      }),
    );

    renderApp("/app");
    await user.click(await screen.findByRole("button", { name: "退出登录" }));
    expect(
      await screen.findByRole("heading", { name: "登录 LifeQuest" }),
    ).toBeInTheDocument();
  });

  it("退出失败时保留当前用户并提供安全的重试反馈", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/v1/auth/logout", () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "private cookie detail",
              details: { token: "secret" },
              requestId: "request-logout",
            },
          },
          { status: 500 },
        ),
      ),
    );

    renderApp("/app");
    await user.click(await screen.findByRole("button", { name: "退出登录" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("未能退出登录");
    expect(
      screen.getByRole("heading", { name: "今日任务" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/private|secret/i)).not.toBeInTheDocument();
  });

  it("认证页有一级标题且应用壳提供移动端主要导航", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(
          {
            error: {
              code: "UNAUTHENTICATED",
              message: "请先登录。",
              details: {},
              requestId: "request-me",
            },
          },
          { status: 401 },
        ),
      ),
    );
    const authView = renderApp("/login");
    expect(
      await screen.findByRole("heading", { level: 1, name: "登录 LifeQuest" }),
    ).toBeInTheDocument();
    authView.unmount();

    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json({ data: { user: publicUser } }),
      ),
    );
    renderApp("/app");
    const mobileNavigation = await screen.findByRole("navigation", {
      name: "移动端主要导航",
    });
    expect(
      within(mobileNavigation).getByRole("link", { name: "仪表盘" }),
    ).toHaveAttribute("href", "/app");
  });

  it("为未知路径显示可返回的 404 页面", async () => {
    const user = userEvent.setup();
    renderApp("/unknown-sector");

    expect(
      await screen.findByRole("heading", { name: "航线未收录" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "返回控制台" }));
    expect(
      await screen.findByRole("heading", { name: "今日任务" }),
    ).toBeInTheDocument();
  });
});
