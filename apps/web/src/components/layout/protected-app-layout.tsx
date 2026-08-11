import { Navigate, Outlet, useLocation } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/features/auth/hooks/use-current-user";
import { AppShell } from "./app-shell";

export function ProtectedAppLayout() {
  const location = useLocation();
  const currentUser = useCurrentUser();

  if (currentUser.isPending) {
    return (
      <main className="app-loading" aria-label="正在载入任务控制台">
        <Skeleton className="loading-nav" />
        <Skeleton className="loading-content" />
      </main>
    );
  }

  if (currentUser.isError) {
    return (
      <main className="route-error">
        <Alert variant="destructive">
          <AlertTitle>控制台连接失败</AlertTitle>
          <AlertDescription>
            无法读取账号资料，请检查网络后重试。
          </AlertDescription>
        </Alert>
        <Button onClick={() => void currentUser.refetch()}>重新连接</Button>
      </main>
    );
  }

  if (!currentUser.data) {
    return (
      <Navigate
        replace
        state={{
          from: `${location.pathname}${location.search}${location.hash}`,
        }}
        to="/login"
      />
    );
  }

  return (
    <AppShell user={currentUser.data}>
      <Outlet context={currentUser.data} />
    </AppShell>
  );
}
