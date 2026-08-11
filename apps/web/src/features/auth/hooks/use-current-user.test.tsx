import { HttpResponse, delay, http } from "msw";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiClientError, httpClient } from "../../../lib/http-client";
import { publicUser } from "../../../test/handlers";
import { TestProviders } from "../../../test/providers";
import { server } from "../../../test/server";
import { useCurrentUser } from "./use-current-user";

const errorBody = (
  code: "UNAUTHENTICATED" | "INVALID_SESSION" | "INTERNAL_ERROR",
) => ({
  error: {
    code,
    message: code === "INTERNAL_ERROR" ? "服务器暂时无法处理请求" : "请先登录",
    details: {},
    requestId: `request_${code.toLowerCase()}`,
  },
});

describe("useCurrentUser", () => {
  it("returns the authenticated public user", async () => {
    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: TestProviders,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(publicUser);
  });

  it("returns null only after the API reports a final 401", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 }),
      ),
      http.post("*/api/v1/auth/refresh", () =>
        HttpResponse.json(errorBody("INVALID_SESSION"), { status: 401 }),
      ),
    );

    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: TestProviders,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("refreshes an expired session once and then returns the user", async () => {
    let meCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.get("*/api/v1/auth/me", () => {
        meCalls += 1;
        return meCalls === 1
          ? HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 })
          : HttpResponse.json({ data: { user: publicUser } });
      }),
      http.post("*/api/v1/auth/refresh", () => {
        refreshCalls += 1;
        return HttpResponse.json({ data: { user: publicUser } });
      }),
    );

    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: TestProviders,
    });

    await waitFor(() => expect(result.current.data).toEqual(publicUser));
    expect(meCalls).toBe(2);
    expect(refreshCalls).toBe(1);
  });

  it("keeps a server error as an error instead of treating it as logged out", async () => {
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(errorBody("INTERNAL_ERROR"), { status: 500 }),
      ),
    );

    const { result } = renderHook(() => useCurrentUser(), {
      wrapper: TestProviders,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeInstanceOf(ApiClientError);
    expect(result.current.error).toMatchObject({
      status: 500,
      code: "INTERNAL_ERROR",
      requestId: "request_internal_error",
    });
  });
});

describe("httpClient refresh coordination", () => {
  it("shares one refresh across concurrent 401 responses and replays each request", async () => {
    let expired = true;
    let meCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.get("*/api/v1/auth/me", () => {
        meCalls += 1;
        return expired
          ? HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 })
          : HttpResponse.json({ data: { user: publicUser } });
      }),
      http.post("*/api/v1/auth/refresh", async () => {
        refreshCalls += 1;
        await delay(20);
        expired = false;
        return HttpResponse.json({ data: { user: publicUser } });
      }),
    );

    const responses = await Promise.all([
      httpClient<{ data: { user: typeof publicUser } }>("/auth/me"),
      httpClient<{ data: { user: typeof publicUser } }>("/auth/me"),
      httpClient<{ data: { user: typeof publicUser } }>("/auth/me"),
    ]);

    expect(responses.map((response) => response.data.user)).toEqual([
      publicUser,
      publicUser,
      publicUser,
    ]);
    expect(refreshCalls).toBe(1);
    expect(meCalls).toBe(6);
  });

  it("rejects every waiter consistently when their shared refresh fails", async () => {
    let refreshCalls = 0;
    server.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 }),
      ),
      http.post("*/api/v1/auth/refresh", async () => {
        refreshCalls += 1;
        await delay(20);
        return HttpResponse.json(errorBody("INVALID_SESSION"), { status: 401 });
      }),
    );

    const results = await Promise.allSettled([
      httpClient("/auth/me"),
      httpClient("/auth/me"),
      httpClient("/auth/me"),
    ]);

    expect(refreshCalls).toBe(1);
    for (const result of results) {
      expect(result.status).toBe("rejected");
      if (result.status === "rejected") {
        expect(result.reason).toMatchObject({
          status: 401,
          code: "INVALID_SESSION",
          requestId: "request_invalid_session",
        });
      }
    }
  });

  it("releases a failed refresh lock so a later request can refresh again", async () => {
    let expired = true;
    let refreshCalls = 0;
    server.use(
      http.get("*/api/v1/auth/me", () =>
        expired
          ? HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 })
          : HttpResponse.json({ data: { user: publicUser } }),
      ),
      http.post("*/api/v1/auth/refresh", () => {
        refreshCalls += 1;
        if (refreshCalls === 1) {
          return HttpResponse.json(errorBody("INVALID_SESSION"), {
            status: 401,
          });
        }
        expired = false;
        return HttpResponse.json({ data: { user: publicUser } });
      }),
    );

    await expect(httpClient("/auth/me")).rejects.toMatchObject({
      code: "INVALID_SESSION",
    });
    await expect(httpClient("/auth/me")).resolves.toEqual({
      data: { user: publicUser },
    });
    expect(refreshCalls).toBe(2);
  });

  it("reuses a completed refresh when a slower concurrent request returns 401 later", async () => {
    let expired = true;
    let refreshCalls = 0;
    let markSlowRequestStarted: (() => void) | undefined;
    const slowRequestStarted = new Promise<void>((resolve) => {
      markSlowRequestStarted = resolve;
    });
    server.use(
      http.get("*/api/v1/protected/slow", async () => {
        const wasExpired = expired;
        markSlowRequestStarted?.();
        await delay(60);
        return wasExpired
          ? HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 })
          : HttpResponse.json({ data: { user: publicUser } });
      }),
      http.get("*/api/v1/protected/fast", () =>
        expired
          ? HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 })
          : HttpResponse.json({ data: { user: publicUser } }),
      ),
      http.post("*/api/v1/auth/refresh", async () => {
        refreshCalls += 1;
        await delay(10);
        expired = false;
        return HttpResponse.json({ data: { user: publicUser } });
      }),
    );

    const slowRequest = httpClient("/protected/slow");
    await slowRequestStarted;
    const fastRequest = httpClient("/protected/fast");

    await expect(Promise.all([slowRequest, fastRequest])).resolves.toEqual([
      { data: { user: publicUser } },
      { data: { user: publicUser } },
    ]);
    expect(refreshCalls).toBe(1);
  });

  it("replays an original request at most once", async () => {
    let meCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.get("*/api/v1/auth/me", () => {
        meCalls += 1;
        return HttpResponse.json(errorBody("UNAUTHENTICATED"), { status: 401 });
      }),
      http.post("*/api/v1/auth/refresh", () => {
        refreshCalls += 1;
        return HttpResponse.json({ data: { user: publicUser } });
      }),
    );

    await expect(httpClient("/auth/me")).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });
    expect(meCalls).toBe(2);
    expect(refreshCalls).toBe(1);
  });
});

describe("httpClient request and error contract", () => {
  it("always includes cookies and adds JSON headers without overwriting callers", async () => {
    server.use(
      http.post("*/api/v1/echo", async ({ request }) => {
        expect(request.credentials).toBe("include");
        expect(request.headers.get("content-type")).toBe("application/json");
        expect(request.headers.get("x-quest-id")).toBe("quest_1");
        expect(await request.json()).toEqual({ title: "晨间远征" });
        return HttpResponse.json({ data: { accepted: true } });
      }),
    );

    await expect(
      httpClient("/echo", {
        method: "POST",
        headers: { "X-Quest-Id": "quest_1" },
        body: JSON.stringify({ title: "晨间远征" }),
      }),
    ).resolves.toEqual({ data: { accepted: true } });
  });

  it.each([
    ["empty", () => new HttpResponse(null, { status: 502 })],
    ["text", () => new HttpResponse("upstream failed", { status: 502 })],
    [
      "malformed JSON",
      () => HttpResponse.json({ problem: "unknown" }, { status: 502 }),
    ],
  ])("safely normalizes a %s non-JSON API error", async (suffix, response) => {
    server.use(
      http.get(`*/api/v1/failure-${suffix.replace(" ", "-")}`, response),
    );

    await expect(
      httpClient(`/failure-${suffix.replace(" ", "-")}`, undefined, {
        skipRefresh: true,
      }),
    ).rejects.toMatchObject({
      status: 502,
      code: "INTERNAL_ERROR",
      details: {},
    });
  });
});
