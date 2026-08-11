# LifeQuest

LifeQuest 是一个把个人成长做成“冒险控制台”的全栈 TypeScript 学习项目。当前仓库完成的是**第一阶段：身份认证垂直切片**，可以真实注册、登录、刷新页面保持会话、读取当前用户并退出；目标、任务、习惯和成就仍在后续路线中。

项目适合一边运行一边阅读：前端是 React 19，后端是 Express 5，数据存入 MySQL 8.4，前后端通过共享的 Zod Schema 保持契约一致。

## 当前已实现

- 深色“冒险控制台”注册、登录、仪表盘、404 和响应式应用壳。
- React Router 受保护路由，以及 TanStack Query 管理的当前用户状态。
- React Hook Form + Zod 表单校验和中文错误提示。
- Express 分层认证 API：注册、登录、刷新、当前用户、退出。
- HttpOnly Cookie、短期 JWT Access Token、可轮换 Refresh Token。
- Prisma + MySQL 用户与会话持久化。
- Vitest、React Testing Library、MSW、Supertest 和真实 Playwright E2E。
- ESLint、Prettier、严格 TypeScript、构建和 GitHub Actions 质量门槛。

尚未实现：目标/任务 CRUD、习惯、专注计时、成就、统计图表和演示数据。仪表盘中的“任务舱正在接入”是下一阶段说明，不是假数据。

## 技术栈

| 层级       | 主要技术                                            | 在项目中的作用               |
| ---------- | --------------------------------------------------- | ---------------------------- |
| Web        | React 19、Vite、React Router 7                      | 页面、路由与渲染             |
| 状态与表单 | TanStack Query、React Hook Form、Zod                | 服务端状态、表单状态和校验   |
| UI         | Tailwind CSS 4、shadcn/ui、Lucide                   | 设计系统和组件               |
| API        | Node.js 24、Express 5                               | REST API 和中间件管线        |
| 数据库     | Prisma 7、MySQL 8.4                                 | 类型安全查询、迁移和持久化   |
| 测试       | Vitest、Testing Library、MSW、Supertest、Playwright | 单元、集成、组件和浏览器验收 |

## 目录导览

```text
lifequest/
├── apps/
│   ├── web/                 # React 应用、组件测试和 Playwright E2E
│   └── api/                 # Express API、Prisma Schema、迁移和 API 测试
├── packages/shared/         # 前后端共用的 Zod Schema 与 TypeScript 类型
├── docker/mysql/init/       # 本地 MySQL 初始化脚本
├── docs/learning-path.md    # 推荐阅读顺序和动手练习
├── .github/workflows/ci.yml # Node 24 + MySQL 8.4 的持续集成
├── docker-compose.yml       # 开发库 3306、隔离测试库 3307
└── package.json             # Monorepo 根命令
```

## 请求如何流动

```mermaid
flowchart LR
  UI["React 页面 / 表单"] --> Query["TanStack Query"]
  Query --> Client["HTTP Client（自动携带 Cookie）"]
  Client --> Route["Express Route"]
  Route --> Middleware["认证 / 限流 / 请求 ID"]
  Middleware --> Controller["Controller"]
  Controller --> Service["AuthService"]
  Service --> Prisma["Prisma Client"]
  Prisma --> MySQL["MySQL 8.4"]
  Schema["共享 Zod Schema"] -. 校验输入与响应 .-> UI
  Schema -. 校验输入与响应 .-> Route
```

API 统一位于 `/api/v1`。成功响应形如 `{ "data": ... }`，错误响应形如 `{ "error": { "code", "message", "details", "requestId" } }`。

## 从零启动

### 1. 准备软件

- Node.js 24（必须是 `>=24 <25`）
- npm（随 Node 安装）
- Docker Desktop
- Git
- Navicat（可选，只是查看/操作数据库的客户端，**不能替代 MySQL 服务**）

使用 nvm 时：

```bash
nvm install 24.18.0
nvm use 24.18.0
node --version
```

### 2. 安装依赖并创建环境文件

```bash
npm ci
npx playwright install chromium
cp .env.example .env
cp .env.test.example .env.test
```

Chromium 只用于真实浏览器 E2E；如果暂时只学习组件测试，可以稍后再安装。

`npm ci` 的项目级 `postinstall` 会使用安全的 `.env.example` 自动生成 Prisma Client，不会连接数据库。修改 Prisma Schema 后，也可以手动重新运行下面的 `db:generate` 命令。

修改 `.env` 和 `.env.test` 中的占位密码。`JWT_ACCESS_SECRET` 至少 32 个字符；真实密码和 Token 不要提交到 Git。

默认连接如下：

| 用途     | 主机        | 端口   | 数据库           | 用户                 |
| -------- | ----------- | ------ | ---------------- | -------------------- |
| 开发     | `127.0.0.1` | `3306` | `lifequest`      | `lifequest_app`      |
| 自动测试 | `127.0.0.1` | `3307` | `lifequest_test` | `lifequest_test_app` |

### 3. 启动 MySQL

开发库使用持久化 volume；测试库使用 tmpfs，容器销毁后数据随之消失。

```bash
docker compose up -d mysql mysql-test
docker compose ps
```

只想运行应用时可以只启动开发库：

```bash
docker compose up -d mysql
```

### 4. 生成 Prisma Client 并应用迁移

```bash
npm run db:generate -w apps/api
npm run db:deploy -w apps/api
npm run db:test:deploy -w apps/api
```

`db:generate` 只生成被 Git 忽略的本地 Client；`db:deploy` 使用 `.env` 连接开发库；`db:test:deploy` 明确使用 `.env.test` 连接 3307 测试库。两个 deploy 命令都运行幂等的 `prisma migrate deploy`，不会清空数据库。

### 5. 同时启动 API 和 Web

```bash
npm run dev
```

- Web：<http://localhost:5173>
- API 健康检查：<http://localhost:4000/api/v1/health>

也可以在两个终端分别运行：

```bash
npm run dev -w apps/api
npm run dev -w apps/web
```

### 6. 用 Navicat 查看数据（可选）

新建 MySQL 连接，主机填 `127.0.0.1`，开发端口填 `3306`，用户名、密码和数据库名使用你的 `.env`。测试库端口是 `3307`，平时不要手工修改自动测试正在使用的数据。

## 测试和质量检查

运行完整验证前应启动 `mysql-test`，并确认 `.env.test` 仍指向 `127.0.0.1:3307/lifequest_test`。

```bash
# 全工作区单元、组件和 API 集成测试
npm test -- --run

# 格式、Lint、类型、测试、生产构建（按此顺序）
npm run verify

# 真实启动 API + Web，跑注册→刷新→退出→路由保护
npm run test:e2e -w apps/web
```

E2E 每次使用唯一邮箱，只执行 `prisma migrate deploy`，不会自动运行危险的 `migrate reset`。失败时会在 `apps/web/test-results` 保留截图和 trace，不录制包含密码的视频。

## 常用命令

| 命令                                            | 作用                         |
| ----------------------------------------------- | ---------------------------- |
| `npm run dev`                                   | 同时启动 API 和 Web 开发服务 |
| `npm run build`                                 | 构建所有 workspace           |
| `npm run typecheck`                             | 严格检查所有 TypeScript      |
| `npm run format`                                | 用 Prettier 格式化手写文件   |
| `npm run format:check`                          | 只检查格式，不修改文件       |
| `npm run lint`                                  | 对手写 TS/TSX/JS 运行 ESLint |
| `npm run verify`                                | 执行质量门槛并检查生成目录   |
| `npm run db:generate -w apps/api`               | 生成 Prisma Client           |
| `npm run db:deploy -w apps/api`                 | 向开发库应用已有迁移         |
| `npm run db:migrate -w apps/api -- --name 名称` | 开发新迁移                   |
| `npm run db:test:deploy -w apps/api`            | 向隔离测试库应用已有迁移     |
| `npm run db:studio -w apps/api`                 | 打开 Prisma Studio           |
| `npm run test:e2e -w apps/web`                  | 运行真实 Chromium 认证验收   |

## 认证安全设计

- `lq_access`：15 分钟 JWT，只放在 HttpOnly、SameSite=Lax Cookie。
- `lq_refresh`：30 天随机不透明令牌，也只放在 HttpOnly Cookie。
- 数据库只保存 Refresh Token 的 SHA-256 哈希；刷新时轮换并撤销旧会话。
- 生产环境 Cookie 额外启用 `Secure`。
- 浏览器代码不会把 Token 写入响应正文、URL、`localStorage` 或 `sessionStorage`。
- 测试数据库辅助函数会拒绝任何不是 `127.0.0.1:3307/lifequest_test` 的目标。
- `test:db:prepare` 会清空隔离测试库，只有明确理解目标并需要重建测试数据时才手动运行；E2E 和 CI 不调用它。

## Docker 常见问题

### `docker: command not found`

Docker Desktop 已安装但 CLI 未进入 PATH 时，在 macOS 当前终端运行：

```bash
export PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"
export DOCKER_CLI_PLUGIN_EXTRA_DIRS="/Applications/Docker.app/Contents/Resources/cli-plugins"
docker version
docker compose version
```

### Docker Desktop 已打开但连接失败

先等待菜单栏图标显示引擎已启动，再检查：

```bash
docker context use desktop-linux
docker info
```

### 拉取镜像卡在 credential helper

先在 Docker Desktop 中退出并重新登录，或从 Troubleshoot 重启 Desktop。若只需验证匿名拉取，可临时绕过损坏的本机凭据配置：

```bash
mkdir -p /tmp/lifequest-docker-config
DOCKER_CONFIG=/tmp/lifequest-docker-config docker pull mysql:8.4
```

拉取完成后回到普通 `docker compose` 命令；不要删除不理解的 Docker 配置或系统文件。

## 学习建议与下一阶段

第一次阅读建议不要从页面样式开始，而是沿着“共享契约 → API → 数据库 → 认证服务 → 前端数据层 → 表单 → 路由”追踪一次注册请求。完整顺序和练习见 [React 全栈学习路线](docs/learning-path.md)。

下一阶段将实现目标与任务 CRUD、筛选/分页和第一次 XP 结算；之后再加入习惯、专注、成就与分析视图。
