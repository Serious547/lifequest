# LifeQuest Web

这里是 LifeQuest 的 React 19 前端 workspace，包含注册/登录页面、受保护路由、冒险控制台应用壳、组件测试和真实 Playwright E2E。

完整安装、MySQL/API 启动、安全边界和常用命令请阅读仓库根目录的 [README](../../README.md)；推荐代码阅读顺序见 [第一阶段学习路线](../../docs/learning-path.md)。

在仓库根目录运行常用 Web 命令：

```bash
npm run dev -w apps/web
npm run lint -w apps/web
npm run typecheck -w apps/web
npm run build -w apps/web
npm run test:e2e -w apps/web
```

单独启动 Web 时，真实认证仍需要根 `.env` 中配置的 API 和已启动的 `apps/api`。本项目的标准代码质量配置是根级 ESLint flat config 与 Prettier，不使用 Vite 模板文档中的默认规则。
