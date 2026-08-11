import { apiErrorSchema, type ApiErrorCode } from "@lifequest/shared";
import { env } from "../config/env";

export type HttpClientOptions = {
  skipRefresh?: boolean;
};

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly requestId: string;
  readonly details: Record<string, unknown>;

  constructor(input: {
    status: number;
    code: ApiErrorCode;
    message: string;
    requestId: string;
    details: Record<string, unknown>;
  }) {
    super(input.message);
    this.name = "ApiClientError";
    this.status = input.status;
    this.code = input.code;
    this.requestId = input.requestId;
    this.details = input.details;
  }
}

type RefreshCycle = {
  generation: number;
  promise: Promise<void>;
};

let completedRefreshGeneration = 0;
let latestRefreshCycle: RefreshCycle | null = null;

function requestHeaders(headers: HeadersInit | undefined): Headers {
  const result = new Headers(headers);
  if (!result.has("Content-Type")) {
    result.set("Content-Type", "application/json");
  }
  return result;
}

async function responseBody(response: Response): Promise<unknown> {
  const body = await response.text();
  if (body.length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(body) as unknown;
  } catch {
    return undefined;
  }
}

function apiError(response: Response, body: unknown): ApiClientError {
  const parsed = apiErrorSchema.safeParse(body);
  if (parsed.success) {
    return new ApiClientError({
      status: response.status,
      code: parsed.data.error.code,
      message: parsed.data.error.message,
      requestId: parsed.data.error.requestId,
      details: parsed.data.error.details,
    });
  }

  return new ApiClientError({
    status: response.status,
    code: "INTERNAL_ERROR",
    message: "服务器返回了无法识别的错误响应",
    requestId: response.headers.get("x-request-id") ?? "unknown",
    details: {},
  });
}

function refreshSession(requestGeneration: number): Promise<void> {
  if (
    latestRefreshCycle &&
    latestRefreshCycle.generation > requestGeneration
  ) {
    return latestRefreshCycle.promise;
  }

  const generation = completedRefreshGeneration + 1;
  const promise = request<unknown>(
    "/auth/refresh",
    { method: "POST" },
    { skipRefresh: true },
    false,
    completedRefreshGeneration,
  ).then(
    () => {
      completedRefreshGeneration = generation;
    },
    (error: unknown) => {
      completedRefreshGeneration = generation;
      throw error;
    },
  );

  latestRefreshCycle = { generation, promise };
  return promise;
}

async function request<T>(
  path: string,
  init: RequestInit | undefined,
  options: HttpClientOptions,
  hasRetried: boolean,
  requestGeneration: number,
): Promise<T> {
  const response = await fetch(`${env.API_URL}/api/v1${path}`, {
    ...init,
    credentials: "include",
    headers: requestHeaders(init?.headers),
  });
  const body = await responseBody(response);

  if (response.ok) {
    return body as T;
  }

  const error = apiError(response, body);
  if (error.status === 401 && !options.skipRefresh && !hasRetried) {
    await refreshSession(requestGeneration);
    return request<T>(path, init, options, true, requestGeneration);
  }

  throw error;
}

export function httpClient<T>(
  path: string,
  init?: RequestInit,
  options: HttpClientOptions = {},
): Promise<T> {
  return request<T>(path, init, options, false, completedRefreshGeneration);
}
