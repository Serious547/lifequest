import type { PublicUser } from "@lifequest/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Compass,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { PropsWithChildren } from "react";
import { NavLink, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { authApi, authKeys } from "@/features/auth/api/auth-api";

type AppShellProps = PropsWithChildren<{ user: PublicUser }>;

export function AppShell({ children, user }: AppShellProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      queryClient.setQueryData(authKeys.currentUser, null);
      void navigate("/login", { replace: true });
    },
  });

  return (
    <div className="app-shell">
      <aside className="mission-nav">
        <div className="shell-brand" aria-label="LIFE//QUEST">
          <Compass aria-hidden="true" />
          <span>
            LIFE<span>//</span>QUEST
          </span>
        </div>
        <div className="user-callout">
          <span className="avatar" aria-hidden="true">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <span>
            <strong>{user.name}</strong>
            <small>
              LV.{user.level} · {user.totalXp} XP
            </small>
          </span>
        </div>
        <nav aria-label="主要导航">
          <NavLink to="/app" end>
            <LayoutDashboard aria-hidden="true" />
            <span>仪表盘</span>
          </NavLink>
          <span className="nav-locked" aria-disabled="true">
            <Sparkles aria-hidden="true" />
            <span>
              任务系统<small>即将开放</small>
            </span>
          </span>
        </nav>
        <Button
          className="logout-button"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
          variant="ghost"
        >
          <LogOut aria-hidden="true" />
          {logout.isPending ? "正在退出…" : "退出登录"}
        </Button>
      </aside>
      <div className="shell-main">
        <header className="mobile-shell-header">
          <span className="shell-brand" aria-label="LIFE//QUEST">
            <Compass aria-hidden="true" /> LIFE<span>//</span>QUEST
          </span>
          <nav aria-label="移动端主要导航">
            <NavLink aria-label="仪表盘" end to="/app">
              <LayoutDashboard aria-hidden="true" />
            </NavLink>
          </nav>
          <Button
            aria-label="移动端退出登录"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
            size="icon"
            variant="ghost"
          >
            <LogOut aria-hidden="true" />
          </Button>
        </header>
        {logout.isError ? (
          <Alert className="shell-logout-error" variant="destructive">
            <ShieldAlert aria-hidden="true" />
            <AlertTitle>未能退出登录</AlertTitle>
            <AlertDescription>
              会话仍然有效，请检查网络后再次尝试。
            </AlertDescription>
          </Alert>
        ) : null}
        {children}
      </div>
    </div>
  );
}
