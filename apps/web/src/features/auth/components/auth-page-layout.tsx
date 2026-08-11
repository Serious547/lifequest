import { LoaderCircle, Radio, Route, TriangleAlert } from "lucide-react";
import type { PropsWithChildren } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { safeAuthDestination } from "../auth-navigation";
import { useCurrentUser } from "../hooks/use-current-user";

type AuthPageLayoutProps = PropsWithChildren<{
  mode: "login" | "register";
}>;

const routeSteps = ["建立账号", "进入控制台", "创建首个任务"];

export function AuthPageLayout({ children, mode }: AuthPageLayoutProps) {
  const location = useLocation();
  const currentUser = useCurrentUser();

  if (currentUser.isPending) {
    return (
      <main className="route-loading" aria-label="正在确认登录状态">
        <Skeleton className="loading-brand" />
        <Skeleton className="loading-panel" />
      </main>
    );
  }

  if (currentUser.data)
    return <Navigate replace to={safeAuthDestination(location.state)} />;

  if (currentUser.isError) {
    return (
      <main className="route-error">
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>
            <h1>无法确认登录状态</h1>
          </AlertTitle>
          <AlertDescription>
            任务终端暂时无法读取会话，请检查网络后重新连接。
          </AlertDescription>
        </Alert>
        <Button
          disabled={currentUser.isFetching}
          onClick={() => void currentUser.refetch()}
        >
          {currentUser.isFetching ? (
            <>
              <LoaderCircle className="spin" aria-hidden="true" />
              正在连接…
            </>
          ) : (
            "重新连接"
          )}
        </Button>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="mission-briefing" aria-labelledby="mission-title">
        <header className="brand-row">
          <Link className="brand" to="/login" aria-label="LifeQuest 登录首页">
            LIFE<span>//</span>QUEST
          </Link>
          <span className="system-status">
            <Radio aria-hidden="true" /> SYSTEM ONLINE
          </span>
        </header>

        <div className="briefing-copy">
          <p className="eyebrow">PERSONAL GROWTH TERMINAL</p>
          <h2 id="mission-title">
            把今天写进
            <br />
            你的任务日志
          </h2>
          <p className="briefing-lead">
            把目标拆成可执行的行动，让每一次完成都有迹可循。
          </p>
        </div>

        <div className="quest-route" aria-label="开始使用 LifeQuest 的三个阶段">
          <div className="route-heading">
            <Route aria-hidden="true" />
            <span>任务航线 / ONBOARDING ROUTE</span>
          </div>
          <ol>
            {routeSteps.map((step, index) => {
              const active = mode === "register" ? index === 0 : index === 1;
              return (
                <li
                  className={active ? "active" : undefined}
                  aria-current={active ? "step" : undefined}
                  key={step}
                >
                  <span className="route-node" aria-hidden="true" />
                  <span>{step}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="auth-access" aria-labelledby="auth-title">
        <Card className="auth-card">
          <CardHeader>
            <p className="access-code">
              ACCESS / {mode === "login" ? "LOGIN" : "REGISTER"}
            </p>
            <h1 className="auth-page-title" id="auth-title">
              {mode === "login" ? "登录 LifeQuest" : "创建冒险者账号"}
            </h1>
            <CardDescription>
              {mode === "login"
                ? "继续你的任务航线。"
                : "登记身份，领取个人成长控制台权限。"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {children}
            <p className="auth-switch">
              {mode === "login" ? "还没有账号？" : "已经建立账号？"}
              <Link
                state={location.state}
                to={mode === "login" ? "/register" : "/login"}
              >
                {mode === "login" ? "创建账号" : "返回登录"}
              </Link>
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
