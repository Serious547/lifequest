import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { describe, expect, it } from "vitest";
import { renderApp } from "../test/render";
import { server } from "../test/server";

describe("页面可访问性", () => {
  it("登录页没有 serious 或 critical axe 问题", async () => {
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
    const { container } = renderApp("/login");
    await screen.findByRole("heading", { name: "登录 LifeQuest" });

    const results = await axe(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    const seriousOrCritical = results.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    );
    expect(seriousOrCritical).toEqual([]);
  });

  it("仪表盘没有 serious 或 critical axe 问题", async () => {
    const { container } = renderApp("/app");
    await screen.findByRole("heading", { name: "今日任务" });

    const results = await axe(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    const seriousOrCritical = results.violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    );
    expect(seriousOrCritical).toEqual([]);
  });
});
