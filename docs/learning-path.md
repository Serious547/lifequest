# LifeQuest 第一阶段学习路线

这条路线面向已经会 JavaScript/TypeScript 基础、刚开始系统学习 React 的读者。不要试图一次看完所有文件；每一节先运行项目，再沿一次真实数据流阅读，并完成一个小练习。

建议先开三个终端：一个运行 `npm run dev`，一个运行测试，另一个用于查看代码和数据库。开始前按根 [README](../README.md) 启动 MySQL、应用迁移。

## 0. 先建立全局地图

先观察三个 workspace：

- `packages/shared`：前端和后端共同遵守的契约。
- `apps/api`：接收 HTTP 请求、执行认证规则、读写 MySQL。
- `apps/web`：渲染页面、提交表单、缓存当前用户。

运行：

```bash
npm run typecheck
npm test -- --run
```

观察 npm workspaces 如何让一个根命令检查三个子项目，以及根 `vitest.config.ts` 如何把 API、Web、Shared 分成独立测试项目。

练习：在纸上画出注册请求经过的文件，之后每学完一节回来修正一次。

## 1. 共享 Schema：先定义边界

建议文件：

- `packages/shared/src/auth.ts`
- `packages/shared/src/api.ts`
- `packages/shared/src/auth.test.ts`
- `packages/shared/src/index.ts`

重点语法：

- `z.object()`、`.transform()`、`.refine()`：运行时校验、标准化和跨字段规则。
- `z.infer<typeof schema>`：从运行时 Schema 推导 TypeScript 类型，避免手写两份契约。
- `type`、联合类型、`as const`、命名导出。
- `safeParse` 与测试里的字面量期望值。

观察：注册邮箱会标准化，密码规则在浏览器和 API 两端复用；`PublicUser` 不包含密码哈希和 Token。

练习：先给昵称“只有空格”的情况增加一个失败测试，再调整 Schema。按 RED → GREEN 顺序运行：

```bash
npm test -- --run packages/shared/src/auth.test.ts
```

## 2. Express App：理解中间件管线

建议文件：

- `apps/api/src/app.ts`
- `apps/api/src/server.ts`
- `apps/api/src/middleware/request-id.ts`
- `apps/api/src/middleware/error-handler.ts`
- `apps/api/tests/health.test.ts`

重点语法：

- 工厂函数 `createApp(options)` 与依赖注入。
- Express `app.use()`、路由顺序和错误处理中间件。
- TypeScript `interface`、可选属性和具名参数对象。
- ESM 相对导入为什么在 TypeScript 源码中写 `.js`。

观察：`server.ts` 只负责监听端口；`app.ts` 可以不真正占用端口就被 Supertest 测试。请求 ID、日志、安全头、CORS、JSON、Cookie 解析都发生在业务路由之前。

练习：给健康检查响应增加一个不会暴露敏感信息的版本字段。先改 Supertest 期望并看到失败，再写实现。

## 3. Prisma：从 Schema 到 MySQL

建议文件：

- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/20260811024232_init_auth/migration.sql`
- `apps/api/prisma.config.ts`
- `apps/api/src/lib/prisma.ts`
- `apps/api/tests/helpers/database.ts`

重点概念：

- `User` 和 `AuthSession` 的一对多关系、唯一约束、索引和级联删除。
- Prisma 7 driver adapter 如何从 `DATABASE_URL` 创建连接。
- `select` 控制数据库返回字段，避免无意读出敏感列。
- 迁移是数据库结构的版本记录，不等于直接修改生产数据库。

安全观察：测试辅助函数同时核对主机 `127.0.0.1`、端口 `3307` 和数据库 `lifequest_test`。开发库和测试库不能共用端口、库名或账号。

练习：用 Navicat 只读查看 `User` 与 `AuthSession`。注册后比较两张表，确认数据库没有原始密码或原始 Refresh Token。

## 4. AuthService：业务规则放在哪里

建议文件：

- `apps/api/src/features/auth/auth.service.ts`
- `apps/api/src/features/auth/auth.tokens.ts`
- `apps/api/src/features/auth/auth.types.ts`
- `apps/api/src/features/auth/auth.service.test.ts`

重点语法：

- `class`、构造函数依赖注入、`private` 方法。
- `async/await`、Promise、事务和异常分支。
- `Pick`、结构化参数、返回类型与只选择公开字段。
- bcrypt、JWT 签名/验证、随机令牌和 SHA-256 哈希各自解决什么问题。

观察完整刷新流程：验证 Refresh Token 哈希 → 查找未撤销会话 → 撤销旧会话 → 创建新会话 → 返回新令牌对。Controller 不参与这些规则。

练习：在服务测试里增加“已撤销会话不能再次刷新”的用例。先确认测试因缺少/错误行为失败，再写最小修复。

## 5. REST API：Route → Middleware → Controller

建议文件：

- `apps/api/src/features/auth/auth.routes.ts`
- `apps/api/src/features/auth/auth.controller.ts`
- `apps/api/src/middleware/authenticate.ts`
- `apps/api/src/middleware/auth-rate-limit.ts`
- `apps/api/tests/auth.test.ts`

重点语法：

- Express Router 如何把 URL、HTTP Method 和 Controller 对应起来。
- 中间件通过 `next()` 继续管线或提前返回错误。
- Controller 如何解析输入、设置 HttpOnly Cookie 并统一响应形状。
- Supertest agent 如何保留 Cookie，测试真实会话。

打开浏览器开发者工具的 Network 面板完成一次注册。观察 `/api/v1/auth/register` 的请求/响应和 `Set-Cookie`；JavaScript 不能读取 HttpOnly Cookie 是安全设计，不是缺陷。

练习：给不存在的认证路由写一个集成测试，确认错误仍包含统一 `requestId`，且响应中没有 Token。

## 6. HTTP Client 与 TanStack Query：管理服务端状态

建议文件：

- `apps/web/src/lib/http-client.ts`
- `apps/web/src/features/auth/api/auth-api.ts`
- `apps/web/src/features/auth/hooks/use-current-user.ts`
- `apps/web/src/app/providers.tsx`
- 对应的 `*.test.tsx`

重点 React/TS 语法：

- 泛型函数 `httpClient<T>()` 如何描述响应类型。
- `fetch` 的 `credentials: "include"` 为什么是 Cookie 认证所必需的。
- `useQuery`、query key、缓存和请求状态。
- 多个 401 请求如何共享一个刷新 Promise，避免刷新风暴。
- React Provider 和 `PropsWithChildren`。

观察：用户是服务端状态，保存在 TanStack Query Cache，不放 Zustand 或浏览器持久化存储。`useCurrentUser` 必须区分“明确未登录”和“网络故障”，否则会把故障伪装成退出登录。

练习：在浏览器 Network 面板把 API 切成离线，观察受保护布局显示的错误与重试；恢复网络后点击重试，不要刷新整页。

## 7. 表单：React Hook Form + Zod

建议文件：

- `apps/web/src/features/auth/components/auth-form.tsx`
- `apps/web/src/features/auth/components/auth-page-layout.tsx`
- `apps/web/src/features/auth/pages/auth-pages.test.tsx`

重点 React 语法：

- 函数组件、Props、条件渲染和组件组合。
- `useForm`、`register()`、`handleSubmit()`、`formState.errors`。
- `useMutation` 的 `mutationFn`、`onSuccess`、`isPending` 和 `error`。
- JSX 中的展开属性、三元表达式和 `aria-*`。
- `useNavigate`、`useLocation` 与认证后回跳。

观察：表单输入由 React Hook Form 管理，Zod Resolver 复用共享 Schema；成功后直接更新 current-user Query Cache，再导航到安全站内地址。API 的内部 message、details、requestId 不直接显示给用户。

练习：先写组件测试，要求提交中按钮不可重复点击并出现状态文本；确认 RED 后再调整界面。不要用 CSS selector，优先按 label、role 和可见名称定位。

## 8. Router 与受保护布局

建议文件：

- `apps/web/src/app/router.tsx`
- `apps/web/src/components/layout/protected-app-layout.tsx`
- `apps/web/src/components/layout/app-shell.tsx`
- `apps/web/src/features/auth/auth-navigation.ts`
- `apps/web/src/app/router.test.tsx`

重点 React 语法：

- `RouteObject[]`、嵌套路由、`Outlet` 和布局路由。
- `Navigate` 与声明式重定向。
- `useOutletContext<PublicUser>()` 向子页面传递已验证用户。
- 根据 Query 的 pending/error/data/null 四种状态渲染不同界面。

观察：访问 `/app` 时，布局先确认当前用户。未登录才跳转 `/login`，并保存站内 `from`；外部 URL、协议相对 URL 都被白名单逻辑拒绝。退出只有在服务端确认成功后才清空缓存。

练习：访问 `/app?tab=profile#summary`，完成登录后确认 pathname、query 和 hash 都被安全恢复；再尝试构造外部 `from`，确认只能回到 `/app`。

## 9. 测试金字塔与真实 E2E

建议文件：

- `vitest.config.ts`
- `apps/web/src/test/handlers.ts`
- `apps/web/src/test/render.tsx`
- `apps/api/tests/auth.test.ts`
- `apps/web/tests/auth-flow.spec.ts`
- `apps/web/playwright.config.ts`

每一层解决不同问题：

| 层级           | 工具                        | 主要证明                     |
| -------------- | --------------------------- | ---------------------------- |
| Schema/Service | Vitest                      | 边界与业务分支               |
| API 集成       | Supertest + MySQL           | HTTP、Cookie、数据库真实协作 |
| React 组件     | Testing Library + MSW       | 用户操作、渲染、客户端数据流 |
| 浏览器 E2E     | Playwright + 真实 API/MySQL | 整条垂直切片可以工作         |

重点语法：

- `describe`、`it/test`、生命周期钩子和异步断言。
- MSW 在网络边界替代 API，而不是把 React 组件本身 mock 掉。
- Playwright 的 role/label 定位、自动等待、response/console/pageerror 监听。
- E2E 如何精确审计匿名状态下可预期的 401，同时拒绝任何其他 HTTP 或控制台错误。

运行真实验收：

```bash
npm run test:e2e -w apps/web
```

它会应用已有测试迁移、启动 API 和 Web、创建唯一账号、刷新、退出并再次验证路由保护；不会执行 `migrate reset`。

练习：给 E2E 增加“注册后 URL 是 `/app`”的断言。先临时写一个错误期望证明测试会失败，再改为正确的用户可见行为。

## 10. 自己完成一次小功能

推荐练习：“允许用户在仪表盘看到注册邮箱”。按下面顺序做，不要先改页面：

1. 确认共享 `PublicUser` 已允许邮箱，以及 API 公开选择没有敏感字段。
2. 给 Dashboard 组件测试增加用户可见断言并看到 RED。
3. 写最小 JSX 让测试 GREEN。
4. 检查移动端和无障碍测试。
5. 运行 `npm run verify` 和真实 E2E。

完成后，你会完整经历这个仓库的核心循环：**契约 → 服务端 → 客户端数据 → React 渲染 → 分层测试**。下一步再进入目标与任务 CRUD，比直接堆页面更容易理解。
