# LifeQuest 工程基础与身份认证实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标：** 建立可运行、可测试的 LifeQuest TypeScript Monorepo，实现 React 前端、Express API、MySQL 数据库以及完整的注册、登录、刷新、当前用户和退出流程。

**架构：** npm workspaces 管理 `apps/web`、`apps/api` 和 `packages/shared`。前端通过 TanStack Query 调用 `/api/v1` REST API；后端采用 Route → Middleware → Controller → Service → Prisma 分层。Access Token 使用短期 JWT，Refresh Token 使用随机不透明令牌，二者都只通过 HttpOnly Cookie 传输；Refresh Token 只以 SHA-256 哈希形式存入 MySQL。

**技术栈：** Node.js 24 LTS、npm workspaces、React 19、Vite、React Router 7 Data Mode、TanStack Query、React Hook Form、Zod、Tailwind CSS、shadcn/ui、Node.js、Express 5、Prisma ORM 7、MySQL 8.4、Vitest、React Testing Library、MSW、Supertest、Playwright。

## 全局约束

- 使用 Node.js 24 LTS；`package.json` 中设置 `"engines": { "node": ">=24 <25" }`。
- 使用 TypeScript 严格模式；禁止新增 `any`，除非在第三方库边界处附带原因说明。
- API 统一位于 `/api/v1`；成功响应使用 `{ "data": ... }`，错误响应使用 `{ "error": { "code", "message", "details", "requestId" } }`。
- Access Token 和 Refresh Token 均不得写入 `localStorage`、`sessionStorage`、URL 或响应正文。
- TanStack Query 管理全部服务端状态；Zustand 不保存用户或其他服务端实体。
- Controller 不包含业务规则，Prisma 不从 Route 或 Controller 直接调用。
- 用户可见文案使用中文；代码标识符、提交信息和 API 错误码使用英文。
- 每个任务遵循红—绿—重构测试循环，并在任务末尾形成独立提交。
- MySQL 使用 `mysql:8.4` 镜像；开发库和测试库使用不同端口、数据库名和账号。
- 认证 Cookie：`lq_access` 有效期 15 分钟，`lq_refresh` 有效期 30 天；生产环境启用 `Secure`，所有环境启用 `HttpOnly` 和 `SameSite=Lax`。

## 阶段路线图

本规格包含多个可独立验收的业务子系统，因此分阶段编写和执行计划：

1. **工程基础与身份认证（本计划）**：形成可注册登录的最小全栈版本。
2. **目标、任务与仪表盘**：实现核心 CRUD、筛选、分页和第一次经验值结算。
3. **习惯与专注计时**：实现日期规则、打卡幂等性、Zustand 计时器和历史记录。
4. **成就与数据分析**：实现 XP 流水、等级、成就判断和 Recharts 聚合视图。
5. **作品级打磨**：完成浅色主题、响应式细节、无障碍、演示数据、学习文档、截图和完整 E2E。

本计划完成后再根据已稳定的真实文件结构编写第 2 阶段计划，避免后续计划引用尚不存在或发生变化的接口。

## 文件结构锁定

```text
.
├── .github/workflows/ci.yml
├── apps/
│   ├── api/
│   │   ├── prisma/schema.prisma
│   │   ├── src/
│   │   │   ├── app.ts
│   │   │   ├── server.ts
│   │   │   ├── config/env.ts
│   │   │   ├── generated/prisma/          # 生成目录，不提交
│   │   │   ├── lib/prisma.ts
│   │   │   ├── middleware/authenticate.ts
│   │   │   ├── middleware/error-handler.ts
│   │   │   ├── middleware/request-id.ts
│   │   │   ├── middleware/request-logger.ts
│   │   │   ├── middleware/auth-rate-limit.ts
│   │   │   └── features/auth/
│   │   │       ├── auth.controller.ts
│   │   │       ├── auth.routes.ts
│   │   │       ├── auth.service.ts
│   │   │       ├── auth.tokens.ts
│   │   │       └── auth.types.ts
│   │   └── tests/
│   │       ├── helpers/database.ts
│   │       ├── health.test.ts
│   │       └── auth.test.ts
│   └── web/
│       ├── src/
│       │   ├── app/providers.tsx
│       │   ├── app/router.tsx
│       │   ├── components/layout/app-shell.tsx
│       │   ├── components/ui/              # shadcn/ui 生成组件
│       │   ├── config/env.ts
│       │   ├── features/auth/
│       │   │   ├── api/auth-api.ts
│       │   │   ├── components/auth-form.tsx
│       │   │   ├── hooks/use-current-user.ts
│       │   │   └── pages/{login,register}.tsx
│       │   ├── lib/http-client.ts
│       │   ├── pages/dashboard.tsx
│       │   └── test/{handlers,render,server,setup}.ts
│       └── tests/auth-flow.spec.ts
├── packages/shared/src/
│   ├── api.ts
│   ├── auth.ts
│   └── index.ts
├── .env.example
├── .prettierignore
├── .prettierrc.json
├── docker-compose.yml
├── eslint.config.js
├── package.json
├── tsconfig.base.json
└── vitest.config.ts
```

---

### Task 1：建立工作区与可测试的前后端最小闭环

**文件：**
- 创建：`package.json`
- 创建：`tsconfig.base.json`
- 创建：`vitest.config.ts`
- 创建：`packages/shared/package.json`
- 创建：`packages/shared/tsconfig.json`
- 创建：`packages/shared/src/index.ts`
- 创建：`apps/api/package.json`
- 创建：`apps/api/tsconfig.json`
- 创建：`apps/api/src/app.ts`
- 创建：`apps/api/src/server.ts`
- 创建：`apps/api/tests/health.test.ts`
- 创建：`apps/web/`（由 Vite React TypeScript 模板生成后收敛）
- 创建：`apps/web/src/app/app.test.tsx`
- 修改：`.gitignore`

**接口：**
- 产出：`createApp(): Express`，后续所有 API 测试复用。
- 产出：`GET /api/v1/health -> { data: { status: "ok" } }`。
- 产出：`@lifequest/shared` 工作区包，后续共享 Schema 从这里导出。

- [ ] **Step 1：只建立工作区和测试运行器，不实现应用行为**

先用 Vite 生成 Web 工程，再创建根工作区、空的 API/Shared 包和统一 TypeScript 配置：

```bash
npm create vite@latest apps/web -- --template react-ts
```

根 `package.json` 写入：

```json
{
  "name": "lifequest",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24 <25" },
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev": "npm run dev --workspaces --if-present",
    "build": "npm run build --workspaces --if-present",
    "test": "vitest --config vitest.config.ts",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "lint": "npm run lint --workspaces --if-present"
  }
}
```

根 `vitest.config.ts` 使用 Vitest 4 的 `test.projects` 配置 API：

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "api",
          root: "./apps/api",
          environment: "node",
          include: ["tests/**/*.test.ts"]
        }
      },
      {
        test: {
          name: "web",
          root: "./apps/web",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test/setup.ts"]
        }
      }
    ]
  }
});
```

在根 `.gitignore` 中添加 `apps/*/dist/` 和 `packages/*/dist/`，以显式忽略各工作区的构建产物。

创建 `apps/api/package.json` 和 `packages/shared/package.json` 后安装依赖：

```bash
npm install
npm install -D vitest@^4
npm install -w apps/api express cors helmet cookie-parser
npm install -D -w apps/api typescript tsx vitest@^4 supertest @types/express @types/cors @types/cookie-parser @types/supertest
npm install -D -w apps/web vitest@^4 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

- [ ] **Step 2：写失败的 API 和 Web 冒烟测试**

```ts
// apps/api/tests/health.test.ts
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("GET /api/v1/health", () => {
  it("returns the API health state", async () => {
    const response = await request(createApp()).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: "ok" } });
  });
});
```

```tsx
// apps/web/src/app/app.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../App";

describe("App", () => {
  it("renders the LifeQuest brand", () => {
    render(<App />);
    expect(screen.getByText("LIFE//QUEST")).toBeInTheDocument();
  });
});
```

- [ ] **Step 3：运行测试并确认应用行为尚未实现**

运行：`npm test -- --run`

预期：API 测试因 `../src/app.js` 不存在而失败；Web 测试因 Vite 默认页面没有 `LIFE//QUEST` 文本而失败。

- [ ] **Step 4：写最小实现让两个冒烟测试通过**

```ts
// apps/api/src/app.ts
import express, { type Express } from "express";

export function createApp(): Express {
  const app = express();
  app.use(express.json());
  app.get("/api/v1/health", (_request, response) => {
    response.json({ data: { status: "ok" } });
  });
  return app;
}
```

把 Vite 默认 `App.tsx` 收敛为一个只渲染 `<h1>LIFE//QUEST</h1>` 的组件；为 Web Vitest 配置 `jsdom` 和 `@testing-library/jest-dom/vitest`；为 API 创建只调用 `createApp().listen(env.PORT)` 的 `server.ts`。

- [ ] **Step 5：运行冒烟测试、类型检查和构建**

运行：`npm test -- --run && npm run typecheck && npm run build`

预期：两个冒烟测试通过，三个工作区都能完成类型检查和构建。

- [ ] **Step 6：提交最小闭环**

```bash
git add package.json package-lock.json tsconfig.base.json vitest.config.ts apps packages .gitignore
git commit -m "构建：初始化 LifeQuest 工作区"
```

---

### Task 2：定义共享认证契约和统一错误结构

**文件：**
- 创建：`packages/shared/src/api.ts`
- 创建：`packages/shared/src/auth.ts`
- 创建：`packages/shared/src/auth.test.ts`
- 修改：`packages/shared/src/index.ts`

**接口：**
- 产出：`registerInputSchema`、`loginInputSchema`、`publicUserSchema`、`apiErrorSchema`。
- 产出：`RegisterInput`、`LoginInput`、`PublicUser`、`ApiErrorResponse`。
- 约定：注册字段为 `name`、`email`、`password`；登录字段为 `email`、`password`。

- [ ] **Step 1：写共享 Schema 的失败测试**

```ts
// packages/shared/src/auth.test.ts
import { describe, expect, it } from "vitest";
import { registerInputSchema } from "./auth.js";

describe("registerInputSchema", () => {
  it("normalizes email and accepts a valid account", () => {
    const result = registerInputSchema.parse({
      name: "Explorer",
      email: "  USER@Example.COM ",
      password: "Quest1234!",
    });
    expect(result.email).toBe("user@example.com");
  });

  it("rejects a weak password", () => {
    const result = registerInputSchema.safeParse({
      name: "Explorer",
      email: "user@example.com",
      password: "12345678",
    });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 2：运行共享包测试并确认失败**

运行：`npm test -- --run packages/shared/src/auth.test.ts`

预期：FAIL，提示 `registerInputSchema` 尚未导出。

- [ ] **Step 3：实现可复用的 Zod 契约**

```ts
// packages/shared/src/auth.ts
import { z } from "zod";

const emailSchema = z.string().trim().email().transform((value) => value.toLowerCase());
const passwordSchema = z.string().min(10).max(72)
  .regex(/[a-z]/, "密码必须包含小写字母")
  .regex(/[A-Z]/, "密码必须包含大写字母")
  .regex(/\d/, "密码必须包含数字")
  .regex(/[^A-Za-z0-9]/, "密码必须包含特殊字符");

export const registerInputSchema = z.object({
  name: z.string().trim().min(2).max(40),
  email: emailSchema,
  password: passwordSchema,
});
export const loginInputSchema = z.object({ email: emailSchema, password: z.string().min(1) });
export const publicUserSchema = z.object({
  id: z.string(), name: z.string(), email: z.string().email(),
  avatarUrl: z.string().url().nullable(), level: z.number().int().positive(), totalXp: z.number().int().nonnegative(),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type PublicUser = z.infer<typeof publicUserSchema>;
```

```ts
// packages/shared/src/api.ts
import { z } from "zod";

export const apiErrorCodeSchema = z.enum([
  "VALIDATION_ERROR", "UNAUTHENTICATED", "INVALID_CREDENTIALS",
  "EMAIL_ALREADY_EXISTS", "INVALID_SESSION", "NOT_FOUND", "INTERNAL_ERROR",
]);
export const apiErrorSchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    message: z.string(),
    details: z.record(z.string(), z.unknown()).default({}),
    requestId: z.string(),
  }),
});
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;
```

```ts
// packages/shared/src/index.ts
export * from "./api.js";
export * from "./auth.js";
```

- [ ] **Step 4：运行共享测试和类型检查**

运行：`npm test -- --run packages/shared/src/auth.test.ts && npm run typecheck -w packages/shared`

预期：测试通过，类型检查无错误。

- [ ] **Step 5：提交共享契约**

```bash
git add packages/shared
git commit -m "feat: add shared authentication contracts"
```

---

### Task 3：建立 MySQL、Prisma 用户与会话持久层

**文件：**
- 创建：`docker-compose.yml`
- 创建：`.env.example`
- 创建：`apps/api/prisma.config.ts`
- 创建：`apps/api/prisma/schema.prisma`
- 创建：`apps/api/src/config/env.ts`
- 创建：`apps/api/src/lib/prisma.ts`
- 创建：`apps/api/tests/helpers/database.ts`
- 创建：`apps/api/tests/database.test.ts`
- 修改：`apps/api/package.json`
- 修改：`.gitignore`

**接口：**
- 产出：`prisma: PrismaClient` 单例。
- 产出：`resetTestDatabase(): Promise<void>`，只允许连接名称以 `_test` 结尾的数据库。
- 数据表：`User` 与 `AuthSession`；`User.email` 唯一，`AuthSession.refreshTokenHash` 唯一。

- [ ] **Step 1：写数据库约束的失败测试**

```ts
// apps/api/tests/database.test.ts
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { resetTestDatabase } from "./helpers/database.js";

afterEach(resetTestDatabase);

describe("User persistence", () => {
  it("enforces normalized email uniqueness", async () => {
    const data = { name: "Explorer", email: "user@example.com", passwordHash: "hash" };
    await prisma.user.create({ data });
    await expect(prisma.user.create({ data })).rejects.toMatchObject({ code: "P2002" });
  });
});
```

- [ ] **Step 2：启动测试库并确认 Prisma 测试失败**

运行：

```bash
docker compose up -d mysql-test
npm run test:db:prepare -w apps/api
npm test -- --run apps/api/tests/database.test.ts
```

预期：在 Schema 和 Prisma Client 尚未生成时失败。

- [ ] **Step 3：实现 Docker 与 Prisma Schema**

`docker-compose.yml` 创建 `mysql`（3306，`lifequest`）和 `mysql-test`（3307，`lifequest_test`）两个 MySQL 8.4 服务，并分别使用非 root 应用账号。

```prisma
// apps/api/prisma/schema.prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "mysql"
}

model User {
  id           String        @id @default(cuid())
  email        String        @unique @db.VarChar(191)
  passwordHash String        @db.VarChar(191)
  name         String        @db.VarChar(40)
  avatarUrl    String?       @db.VarChar(500)
  level        Int           @default(1)
  totalXp      Int           @default(0)
  sessions     AuthSession[]
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
}

model AuthSession {
  id               String    @id @default(cuid())
  userId           String
  refreshTokenHash String    @unique @db.Char(64)
  userAgent        String?   @db.VarChar(255)
  ipAddress        String?   @db.VarChar(45)
  expiresAt        DateTime
  revokedAt        DateTime?
  createdAt        DateTime  @default(now())
  user             User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
}
```

```ts
// apps/api/src/config/env.ts
import { z } from "zod";

export const env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  WEB_ORIGIN: z.string().url(),
  PORT: z.coerce.number().int().positive().default(4000),
}).parse(process.env);
```

```ts
// apps/api/tests/helpers/database.ts
import { env } from "../../src/config/env.js";
import { prisma } from "../../src/lib/prisma.js";

export async function resetTestDatabase(): Promise<void> {
  const databaseName = new URL(env.DATABASE_URL).pathname.slice(1);
  if (!databaseName.endsWith("_test")) throw new Error("Refusing to clear a non-test database");
  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
}
```

```ts
// apps/api/prisma.config.ts
import "dotenv/config";
import { defineConfig, env as prismaEnv } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: prismaEnv("DATABASE_URL") },
});
```

```ts
// apps/api/src/lib/prisma.ts
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const url = new URL(env.DATABASE_URL);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.slice(1),
  connectionLimit: env.NODE_ENV === "test" ? 2 : 10,
});

export const prisma = new PrismaClient({ adapter });
```

`apps/api/package.json` 的脚本固定为 `db:generate: prisma generate`、`db:migrate: prisma migrate dev`、`test:db:prepare: dotenv -e ../../.env.test -- prisma migrate reset --force --skip-seed`、`db:studio: prisma studio`。相应依赖为 `prisma`、`@prisma/client`、`@prisma/adapter-mariadb`、`mariadb`、`dotenv` 和 `dotenv-cli`。

- [ ] **Step 4：迁移数据库并运行约束测试**

运行：

```bash
npm run db:generate -w apps/api
npm run db:migrate -w apps/api -- --name init_auth
npm run test:db:prepare -w apps/api
npm test -- --run apps/api/tests/database.test.ts
```

预期：唯一邮箱测试通过；测试帮助函数拒绝清理非 `_test` 数据库。

- [ ] **Step 5：提交数据库基础**

```bash
git add docker-compose.yml .env.example .gitignore apps/api
git commit -m "feat: add MySQL user and session persistence"
```

---

### Task 4：实现认证领域服务和令牌轮换

**文件：**
- 创建：`apps/api/src/features/auth/auth.types.ts`
- 创建：`apps/api/src/features/auth/auth.tokens.ts`
- 创建：`apps/api/src/features/auth/auth.service.ts`
- 创建：`apps/api/src/features/auth/auth.service.test.ts`

**接口：**
- 消费：`RegisterInput`、`LoginInput`、`PublicUser` 和 `prisma`。
- 产出：`AuthService.register(input, metadata): Promise<AuthResult>`。
- 产出：`AuthService.login(input, metadata): Promise<AuthResult>`。
- 产出：`AuthService.refresh(rawRefreshToken, metadata): Promise<AuthResult>`。
- 产出：`AuthService.logout(rawRefreshToken): Promise<void>`。
- `AuthResult = { user: PublicUser; accessToken: string; refreshToken: string }`。
- 构造函数：`new AuthService(prisma, accessSecret, now?)`，其中 `now` 默认为 `() => new Date()`，测试可注入固定时间。

- [ ] **Step 1：写注册、登录和刷新轮换的失败测试**

```ts
// apps/api/src/features/auth/auth.service.test.ts
const validRegistration = { name: "Explorer", email: "user@example.com", password: "Quest1234!" };
const validLogin = { email: validRegistration.email, password: validRegistration.password };
const metadata = { userAgent: "Vitest", ipAddress: "127.0.0.1" };
const accessSecret = new TextEncoder().encode("test-secret-with-at-least-32-characters");
let service: AuthService;

beforeEach(async () => {
  await resetTestDatabase();
  service = new AuthService(prisma, accessSecret, () => new Date("2026-08-10T00:00:00Z"));
});

it("registers a user without exposing the password hash", async () => {
  const result = await service.register(validRegistration, metadata);
  expect(result.user).toMatchObject({ email: "user@example.com", level: 1, totalXp: 0 });
  expect(result.user).not.toHaveProperty("passwordHash");
  expect(await prisma.authSession.count()).toBe(1);
});

it("rotates a refresh token and revokes the previous session", async () => {
  const first = await service.register(validRegistration, metadata);
  const second = await service.refresh(first.refreshToken, metadata);
  await expect(service.refresh(first.refreshToken, metadata)).rejects.toMatchObject({ code: "INVALID_SESSION" });
  expect(second.refreshToken).not.toBe(first.refreshToken);
});
```

```ts
it("rejects a wrong password without revealing which field failed", async () => {
  await service.register(validRegistration, metadata);
  await expect(service.login({ email: validRegistration.email, password: "Wrong1234!" }, metadata))
    .rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
});

it("rejects a duplicate email", async () => {
  await service.register(validRegistration, metadata);
  await expect(service.register(validRegistration, metadata))
    .rejects.toMatchObject({ code: "EMAIL_ALREADY_EXISTS" });
});

it("rejects a refresh token after logout", async () => {
  const session = await service.login(validLogin, metadata);
  await service.logout(session.refreshToken);
  await expect(service.refresh(session.refreshToken, metadata)).rejects.toMatchObject({ code: "INVALID_SESSION" });
});
```

- [ ] **Step 2：运行服务测试并确认失败**

运行：`npm test -- --run apps/api/src/features/auth/auth.service.test.ts`

预期：FAIL，提示 `AuthService` 和令牌函数不存在。

- [ ] **Step 3：实现最小认证服务**

```ts
// apps/api/src/features/auth/auth.tokens.ts
import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const createRefreshToken = (): string => randomBytes(32).toString("base64url");
export const hashRefreshToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export async function signAccessToken(userId: string, secret: Uint8Array): Promise<string> {
  return new SignJWT({ sub: userId }).setProtectedHeader({ alg: "HS256" })
    .setIssuedAt().setExpirationTime("15m").sign(secret);
}

export async function verifyAccessToken(token: string, secret: Uint8Array): Promise<string> {
  const { payload } = await jwtVerify(token, secret);
  if (!payload.sub) throw new Error("Missing token subject");
  return payload.sub;
}
```

`AuthService` 使用 bcrypt 哈希/比较密码；注册和登录创建会话；刷新操作在一个 Prisma 事务内撤销旧会话并创建新会话；返回用户时显式选择公开字段。

- [ ] **Step 4：运行服务测试并检查覆盖率**

运行：`npm test -- --run apps/api/src/features/auth/auth.service.test.ts --coverage`

预期：注册、登录、轮换、过期和退出测试全部通过，认证服务分支覆盖率不低于 90%。

- [ ] **Step 5：提交认证领域层**

```bash
git add apps/api/src/features/auth apps/api/package.json package-lock.json
git commit -m "feat: implement authentication service"
```

---

### Task 5：暴露安全的认证 REST API

**文件：**
- 创建：`apps/api/src/errors/app-error.ts`
- 创建：`apps/api/src/middleware/request-id.ts`
- 创建：`apps/api/src/middleware/request-logger.ts`
- 创建：`apps/api/src/middleware/auth-rate-limit.ts`
- 创建：`apps/api/src/middleware/authenticate.ts`
- 创建：`apps/api/src/middleware/error-handler.ts`
- 创建：`apps/api/src/features/auth/auth.controller.ts`
- 创建：`apps/api/src/features/auth/auth.routes.ts`
- 创建：`apps/api/tests/auth.test.ts`
- 修改：`apps/api/src/app.ts`

**接口：**
- 产出：`POST /api/v1/auth/register`、`POST /login`、`POST /refresh`、`POST /logout`、`GET /me`。
- 产出：`AuthenticatedRequest`，包含 `auth.userId: string`。
- Cookie 名固定为 `lq_access` 和 `lq_refresh`。

- [ ] **Step 1：写失败的 API 集成测试**

```ts
// apps/api/tests/auth.test.ts
const validRegistration = { name: "Explorer", email: "user@example.com", password: "Quest1234!" };
const app = createApp();

it("registers, sets HttpOnly cookies, and returns a public user", async () => {
  const response = await request(app).post("/api/v1/auth/register").send(validRegistration);
  expect(response.status).toBe(201);
  expect(response.body.data.user.email).toBe("user@example.com");
  expect(response.body.data.user).not.toHaveProperty("passwordHash");
  expect(response.headers["set-cookie"]).toEqual(expect.arrayContaining([
    expect.stringContaining("lq_access="),
    expect.stringContaining("lq_refresh="),
  ]));
  expect(response.headers["set-cookie"].join(";")).toContain("HttpOnly");
});
```

```ts
it("rejects /me without an access cookie", async () => {
  const response = await request(app).get("/api/v1/auth/me");
  expect(response.status).toBe(401);
  expect(response.body.error.code).toBe("UNAUTHENTICATED");
});

it("maps a duplicate email to a stable conflict error", async () => {
  await request(app).post("/api/v1/auth/register").send(validRegistration);
  const response = await request(app).post("/api/v1/auth/register").send(validRegistration);
  expect(response.status).toBe(409);
  expect(response.body.error).toMatchObject({ code: "EMAIL_ALREADY_EXISTS" });
  expect(response.body.error.requestId).toEqual(expect.any(String));
});

it("clears both cookies on logout", async () => {
  const agent = request.agent(app);
  await agent.post("/api/v1/auth/register").send(validRegistration);
  const response = await agent.post("/api/v1/auth/logout");
  expect(response.headers["set-cookie"].join(";")).toContain("Max-Age=0");
});
```

- [ ] **Step 2：运行 API 测试并确认 404 失败**

运行：`npm test -- --run apps/api/tests/auth.test.ts`

预期：认证端点返回 404。

- [ ] **Step 3：实现中间件、Controller 和 Route**

```ts
// Cookie 统一选项（auth.controller.ts 内部私有常量）
const baseCookie = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

const accessCookie = { ...baseCookie, maxAge: 15 * 60 * 1000 };
const refreshCookie = { ...baseCookie, maxAge: 30 * 24 * 60 * 60 * 1000 };
```

安装依赖：

```bash
npm install -w apps/api express-rate-limit pino pino-http bcrypt jose
npm install -D -w apps/api @types/bcrypt
```

`createApp()` 按顺序安装 request ID、Pino 请求日志、Helmet、显式 CORS、`32kb` JSON 大小限制、Cookie Parser、认证限流、认证路由、404 和统一错误中间件。日志序列化器必须移除 `authorization`、`cookie`、`password` 和 Token 字段。Controller 使用共享 Zod Schema 解析请求，调用 `AuthService`，设置 Cookie 并只返回 `{ data: { user } }`。

```ts
// apps/api/src/features/auth/auth.routes.ts
export function createAuthRouter(controller: AuthController): Router {
  const router = Router();
  router.post("/register", controller.register);
  router.post("/login", controller.login);
  router.post("/refresh", controller.refresh);
  router.post("/logout", controller.logout);
  router.get("/me", authenticate, controller.me);
  return router;
}
```

- [ ] **Step 4：运行全部 API 测试和类型检查**

运行：`npm test -- --run apps/api && npm run typecheck -w apps/api`

预期：健康检查、数据库约束、认证服务和认证接口测试全部通过。

- [ ] **Step 5：提交认证 API**

```bash
git add apps/api/src apps/api/tests
git commit -m "feat: expose secure authentication API"
```

---

### Task 6：建立前端 Provider、HTTP 客户端和会话查询

**文件：**
- 创建：`apps/web/src/config/env.ts`
- 创建：`apps/web/src/lib/http-client.ts`
- 创建：`apps/web/src/app/providers.tsx`
- 创建：`apps/web/src/features/auth/api/auth-api.ts`
- 创建：`apps/web/src/features/auth/hooks/use-current-user.ts`
- 创建：`apps/web/src/features/auth/hooks/use-current-user.test.tsx`
- 创建：`apps/web/src/test/handlers.ts`
- 创建：`apps/web/src/test/render.tsx`
- 创建：`apps/web/src/test/server.ts`
- 创建：`apps/web/src/test/setup.ts`
- 修改：`apps/web/src/main.tsx`

**接口：**
- 产出：`httpClient<T>(path, init?, options?): Promise<T>`，其中 `options` 为 `{ skipRefresh?: boolean }`，并始终设置 `credentials: "include"`。
- 产出：`authApi.register`、`login`、`refresh`、`logout`、`me`。
- 产出：`authKeys.currentUser = ["auth", "current-user"]`。
- 产出：`useCurrentUser(): UseQueryResult<PublicUser | null>`。
- 产出：`TestProviders`，统一为 Hook 和组件测试提供隔离的 QueryClient。
- 产出：`publicUser` 固定测试对象，定义在 `test/handlers.ts` 并供页面测试复用。

- [ ] **Step 1：写未登录与登录状态的失败测试**

```tsx
// apps/web/src/features/auth/hooks/use-current-user.test.tsx
it("returns null when the API reports an unauthenticated visitor", async () => {
  server.use(http.get("*/api/v1/auth/me", () =>
    HttpResponse.json({ error: { code: "UNAUTHENTICATED", message: "请先登录", details: {}, requestId: "test" } }, { status: 401 }),
  ));
  const { result } = renderHook(() => useCurrentUser(), { wrapper: TestProviders });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toBeNull();
});
```

再增加“Access Token 过期时只刷新一次，然后重试原请求”的测试。

- [ ] **Step 2：运行 Hook 测试并确认失败**

运行：`npm test -- --run apps/web/src/features/auth/hooks/use-current-user.test.tsx`

预期：FAIL，提示 Hook、测试 Provider 或 MSW Server 不存在。

- [ ] **Step 3：实现 Query Provider 和带刷新锁的 HTTP 客户端**

先安装这一层使用的依赖：

```bash
npm install -w apps/web react-router @tanstack/react-query react-hook-form @hookform/resolvers zod
npm install -D -w apps/web msw @tanstack/react-query-devtools
```

```ts
// apps/web/src/features/auth/api/auth-api.ts
export const authKeys = { currentUser: ["auth", "current-user"] as const };

export const authApi = {
  me: () => httpClient<{ data: { user: PublicUser } }>("/auth/me").then((r) => r.data.user),
  login: (input: LoginInput) => httpClient<{ data: { user: PublicUser } }>("/auth/login", {
    method: "POST", body: JSON.stringify(input),
  }).then((r) => r.data.user),
  register: (input: RegisterInput) => httpClient<{ data: { user: PublicUser } }>("/auth/register", {
    method: "POST", body: JSON.stringify(input),
  }).then((r) => r.data.user),
  refresh: () => httpClient<void>("/auth/refresh", { method: "POST" }, { skipRefresh: true }),
  logout: () => httpClient<void>("/auth/logout", { method: "POST" }, { skipRefresh: true }),
};
```

```ts
// apps/web/src/test/handlers.ts
export const publicUser: PublicUser = {
  id: "user_test", name: "Explorer", email: "user@example.com",
  avatarUrl: null, level: 1, totalXp: 0,
};

export const handlers = [
  http.get("*/api/v1/auth/me", () => HttpResponse.json({ data: { user: publicUser } })),
];
```

`http-client.ts` 只对 401 请求进行一次共享中的 Refresh Promise，刷新成功后重放原请求，失败则抛出带 `code` 和 `requestId` 的 `ApiClientError`。`useCurrentUser` 把最终 401 转换成 `null`，其他错误保持错误状态。

- [ ] **Step 4：运行前端数据层测试**

运行：`npm test -- --run apps/web/src/features/auth && npm run typecheck -w apps/web`

预期：未登录、已登录、单次刷新和刷新失败测试全部通过。

- [ ] **Step 5：提交前端数据层**

```bash
git add apps/web/src package-lock.json
git commit -m "feat: add web authentication data layer"
```

---

### Task 7：实现登录注册页面和受保护应用壳

**文件：**
- 创建：`apps/web/src/features/auth/components/auth-form.tsx`
- 创建：`apps/web/src/features/auth/pages/login.tsx`
- 创建：`apps/web/src/features/auth/pages/register.tsx`
- 创建：`apps/web/src/features/auth/pages/auth-pages.test.tsx`
- 创建：`apps/web/src/components/layout/app-shell.tsx`
- 创建：`apps/web/src/pages/dashboard.tsx`
- 创建：`apps/web/src/pages/not-found.tsx`
- 创建：`apps/web/src/app/router.tsx`
- 创建：`apps/web/src/app/router.test.tsx`
- 修改：`apps/web/src/test/render.tsx`
- 修改：`apps/web/src/App.tsx`
- 修改：`apps/web/src/index.css`

**接口：**
- 消费：`authApi`、`authKeys`、共享输入 Schema 和 `useCurrentUser`。
- 产出：公开路由 `/login`、`/register`；保护路由 `/app`；已登录访问认证页时跳转 `/app`。
- 产出：可复用 `AuthForm`，通过 `mode: "login" | "register"` 区分字段和提交行为。
- 产出：测试函数 `renderApp(initialEntry: string)`，使用 `createMemoryRouter(routes, { initialEntries: [initialEntry] })` 渲染与生产环境相同的 Route Object。

- [ ] **Step 1：写表单和路由保护的失败测试**

```tsx
it("submits normalized registration data and opens the dashboard", async () => {
  const user = userEvent.setup();
  renderApp("/register");
  await user.type(screen.getByLabelText("昵称"), "Explorer");
  await user.type(screen.getByLabelText("邮箱"), "USER@Example.com");
  await user.type(screen.getByLabelText("密码"), "Quest1234!");
  await user.click(screen.getByRole("button", { name: "创建账号" }));
  expect(await screen.findByRole("heading", { name: "今日任务" })).toBeInTheDocument();
});

it("redirects an unauthenticated visitor from /app to /login", async () => {
  renderApp("/app");
  expect(await screen.findByRole("heading", { name: "登录 LifeQuest" })).toBeInTheDocument();
});
```

```tsx
it("shows shared-schema validation before sending the form", async () => {
  const user = userEvent.setup();
  const requestSpy = vi.fn();
  server.use(http.post("*/api/v1/auth/register", () => {
    requestSpy();
    return HttpResponse.json({ data: { user: publicUser } }, { status: 201 });
  }));
  renderApp("/register");
  await user.click(screen.getByRole("button", { name: "创建账号" }));
  expect(await screen.findByText("请输入有效邮箱")).toBeVisible();
  expect(requestSpy).not.toHaveBeenCalled();
});

it("keeps the submit button disabled while registration is pending", async () => {
  const user = userEvent.setup();
  let releaseRequest!: () => void;
  const pendingRequest = new Promise<void>((resolve) => { releaseRequest = resolve; });
  server.use(http.post("*/api/v1/auth/register", async () => {
    await pendingRequest;
    return HttpResponse.json({ data: { user: publicUser } }, { status: 201 });
  }));
  renderApp("/register");
  await user.type(screen.getByLabelText("昵称"), "Explorer");
  await user.type(screen.getByLabelText("邮箱"), "user@example.com");
  await user.type(screen.getByLabelText("密码"), "Quest1234!");
  await user.click(screen.getByRole("button", { name: "创建账号" }));
  expect(screen.getByRole("button", { name: "正在创建…" })).toBeDisabled();
  releaseRequest();
});
```

- [ ] **Step 2：运行页面测试并确认路由或组件不存在**

运行：`npm test -- --run apps/web/src/features/auth/pages apps/web/src/app/router.test.tsx`

预期：FAIL，提示页面和 Router 尚未定义。

- [ ] **Step 3：实现 Adventure Console 认证界面和路由**

安装视觉与无障碍测试依赖，并使用 shadcn CLI 生成本阶段需要的基础组件：

```bash
npm install -w apps/web tailwindcss lucide-react
npm install -D -w apps/web @axe-core/react vitest-axe
npx shadcn@latest init -d --cwd apps/web
npx shadcn@latest add button input label card alert skeleton dropdown-menu --cwd apps/web
```

```tsx
// apps/web/src/app/router.tsx（核心路由形态）
export const routes: RouteObject[] = [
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
```

认证页实现深海军蓝背景、荧光绿主按钮、品牌说明和键盘可见焦点。`ProtectedAppLayout` 在用户查询加载时显示 Skeleton，未登录时使用带 `from` 状态的 `<Navigate>`，已登录时渲染 `AppShell` 和 `<Outlet />`。Dashboard 首版只展示欢迎语、用户等级和说明下一阶段功能的 `EmptyState` 卡片，不伪造业务数据。

- [ ] **Step 4：运行页面测试、axe 检查、类型检查和构建**

运行：`npm test -- --run apps/web && npm run typecheck -w apps/web && npm run build -w apps/web`

预期：表单、路由和冒烟测试全部通过；构建成功；无严重可访问性问题。

- [ ] **Step 5：提交认证界面**

```bash
git add apps/web
git commit -m "feat: add authentication screens and protected shell"
```

---

### Task 8：补齐 CI、本地说明与认证 E2E 验收

**文件：**
- 创建：`.github/workflows/ci.yml`
- 创建：`eslint.config.js`
- 创建：`.prettierrc.json`
- 创建：`.prettierignore`
- 创建：`apps/web/playwright.config.ts`
- 创建：`apps/web/tests/auth-flow.spec.ts`
- 创建：`README.md`
- 创建：`docs/learning-path.md`
- 修改：`package.json`

**接口：**
- 产出：`npm run verify`，顺序执行格式检查、Lint、类型检查、单元/集成测试和构建。
- 产出：可重复执行的注册 → 刷新页面 → 退出 E2E。
- 产出：从零运行 Web、API、MySQL 的中文 README。

- [ ] **Step 1：写认证 E2E 测试**

```ts
// apps/web/tests/auth-flow.spec.ts
test("用户可以注册、保持会话并退出", async ({ page }) => {
  const email = `explorer-${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("昵称").fill("Explorer");
  await page.getByLabel("邮箱").fill(email);
  await page.getByLabel("密码").fill("Quest1234!");
  await page.getByRole("button", { name: "创建账号" }).click();
  await expect(page.getByRole("heading", { name: "今日任务" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Explorer")).toBeVisible();
  await page.getByRole("button", { name: "退出登录" }).click();
  await expect(page.getByRole("heading", { name: "登录 LifeQuest" })).toBeVisible();
});
```

- [ ] **Step 2：运行 E2E 并确认缺少配置或启动服务而失败**

运行：`npm run test:e2e -w apps/web`

预期：FAIL，提示 Playwright 配置或 Web/API Server 尚未配置。

- [ ] **Step 3：实现 Playwright、CI 和文档**

安装根级质量工具和 E2E 工具：

```bash
npm install -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh prettier
npm install -D -w apps/web @playwright/test
npx playwright install chromium
```

根脚本新增：`format:check: prettier --check .`、`lint: eslint .`、`verify: npm run format:check && npm run lint && npm run typecheck && npm test -- --run && npm run build`。

CI 必须包含：

```yaml
services:
  mysql:
    image: mysql:8.4
    env:
      MYSQL_DATABASE: lifequest_test
      MYSQL_USER: lifequest_test
      MYSQL_PASSWORD: lifequest_test
      MYSQL_ROOT_PASSWORD: root_test_only
    ports:
      - 3306:3306
    options: >-
      --health-cmd="mysqladmin ping -h 127.0.0.1"
      --health-interval=10s --health-timeout=5s --health-retries=10
```

README 逐条列出 Node 24、Docker、安装、复制 `.env.example`、启动数据库、迁移、启动开发服务、测试和构建命令。`docs/learning-path.md` 按“共享 Schema → Express App → Prisma → AuthService → REST API → Query Hook → 表单 → 路由保护”的顺序解释阅读路径。

- [ ] **Step 4：执行完整验证**

运行：

```bash
npm run verify
npm run test:e2e -w apps/web
git status --short
```

预期：所有检查与 E2E 通过；Git 状态只包含本任务预期文件；浏览器控制台没有未处理错误。

- [ ] **Step 5：提交第一阶段完整版本**

```bash
git add .github apps/web README.md docs/learning-path.md package.json package-lock.json
git commit -m "test: verify authentication vertical slice"
```

## 第一阶段完成定义

- `docker compose up -d mysql` 后，可以通过根命令启动前后端。
- 用户能注册、登录、刷新页面保持会话、退出，并只能获取自己的用户资料。
- 原始 Token 不会出现在 JavaScript 可访问存储或响应正文。
- API、Service、数据库约束、React Hook、表单、路由和 E2E 测试全部通过。
- `npm run verify` 和生产构建通过。
- README 与学习路线能够让 React 初学者按顺序理解这一阶段代码。
