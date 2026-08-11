import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderApp } from "../../../test/render";
import { publicUser } from "../../../test/handlers";
import { server } from "../../../test/server";

describe("认证页面", () => {
  it("提交规范化后的注册资料并进入仪表盘", async () => {
    const user = userEvent.setup();
    let submittedBody: unknown;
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
      http.post("*/api/v1/auth/register", async ({ request }) => {
        submittedBody = await request.json();
        return HttpResponse.json(
          { data: { user: publicUser } },
          { status: 201 },
        );
      }),
    );

    renderApp("/register");
    await user.type(await screen.findByLabelText("昵称"), "  Explorer  ");
    await user.type(screen.getByLabelText("邮箱"), "USER@Example.com");
    await user.type(screen.getByLabelText("密码"), "Quest1234!");
    await user.click(screen.getByRole("button", { name: "创建账号" }));

    expect(
      await screen.findByRole("heading", { name: "今日任务" }),
    ).toBeInTheDocument();
    expect(submittedBody).toEqual({
      name: "Explorer",
      email: "user@example.com",
      password: "Quest1234!",
    });
  });

  it("提交登录资料并回到安全的站内来源页面", async () => {
    const user = userEvent.setup();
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
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json({ data: { user: publicUser } }),
      ),
    );

    renderApp("/app?panel=briefing");
    await user.type(await screen.findByLabelText("邮箱"), "USER@Example.com");
    await user.type(screen.getByLabelText("密码"), "Quest1234!");
    await user.click(screen.getByRole("button", { name: "进入控制台" }));

    expect(
      await screen.findByRole("heading", { name: "今日任务" }),
    ).toBeInTheDocument();
  });

  it("拒绝把外部 URL 作为登录后的跳转目标", async () => {
    const user = userEvent.setup();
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
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json({ data: { user: publicUser } }),
      ),
    );

    renderApp("/login", { from: "https://evil.example/steal" });
    await user.type(await screen.findByLabelText("邮箱"), "user@example.com");
    await user.type(screen.getByLabelText("密码"), "Quest1234!");
    await user.click(screen.getByRole("button", { name: "进入控制台" }));

    expect(
      await screen.findByRole("heading", { name: "今日任务" }),
    ).toBeInTheDocument();
  });

  it("切换认证模式后仍保留安全的站内回跳地址", async () => {
    const user = userEvent.setup();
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
      http.post("*/api/v1/auth/register", () =>
        HttpResponse.json({ data: { user: publicUser } }, { status: 201 }),
      ),
    );

    const { router } = renderApp("/login", { from: "/app?panel=briefing" });
    await user.click(await screen.findByRole("link", { name: "创建账号" }));
    await user.type(await screen.findByLabelText("昵称"), "Explorer");
    await user.type(screen.getByLabelText("邮箱"), "user@example.com");
    await user.type(screen.getByLabelText("密码"), "Quest1234!");
    await user.click(screen.getByRole("button", { name: "创建账号" }));

    expect(
      await screen.findByRole("heading", { name: "今日任务" }),
    ).toBeInTheDocument();
    expect(router.state.location.search).toBe("?panel=briefing");
  });

  it("使用共享 schema 在发送请求前显示字段错误", async () => {
    const user = userEvent.setup();
    const requestSpy = vi.fn();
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
      http.post("*/api/v1/auth/register", () => {
        requestSpy();
        return HttpResponse.json(
          { data: { user: publicUser } },
          { status: 201 },
        );
      }),
    );

    renderApp("/register");
    await user.type(await screen.findByLabelText("邮箱"), "not-an-email");
    await user.click(await screen.findByRole("button", { name: "创建账号" }));

    expect(await screen.findByText("请输入有效的邮箱地址")).toBeVisible();
    expect(requestSpy).not.toHaveBeenCalled();
  });

  it("注册请求处理期间阻止重复提交并播报状态", async () => {
    const user = userEvent.setup();
    let releaseRequest: (() => void) | undefined;
    const pendingRequest = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });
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
      http.post("*/api/v1/auth/register", async () => {
        await pendingRequest;
        return HttpResponse.json(
          { data: { user: publicUser } },
          { status: 201 },
        );
      }),
    );

    renderApp("/register");
    await user.type(await screen.findByLabelText("昵称"), "Explorer");
    await user.type(screen.getByLabelText("邮箱"), "user@example.com");
    await user.type(screen.getByLabelText("密码"), "Quest1234!");
    await user.click(screen.getByRole("button", { name: "创建账号" }));

    expect(screen.getByRole("button", { name: "正在创建…" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("正在建立账号");
    releaseRequest?.();
  });

  it("把 API 错误映射为明确且安全的中文提示", async () => {
    const user = userEvent.setup();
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
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json(
          {
            error: {
              code: "INVALID_CREDENTIALS",
              message: "internal database detail",
              details: { token: "secret" },
              requestId: "request-login",
            },
          },
          { status: 401 },
        ),
      ),
    );

    renderApp("/login");
    await user.type(await screen.findByLabelText("邮箱"), "user@example.com");
    await user.type(screen.getByLabelText("密码"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "进入控制台" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "邮箱或密码不正确",
    );
    expect(screen.queryByText(/internal|secret/i)).not.toBeInTheDocument();
  });
});
