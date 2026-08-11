import { MapPinned } from "lucide-react";
import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <main className="not-found">
      <p className="error-code">ERROR / 404</p>
      <MapPinned aria-hidden="true" />
      <h1>航线未收录</h1>
      <p>这个坐标不在当前任务地图中。</p>
      <Link className="link-button" to="/app">
        返回控制台
      </Link>
    </main>
  );
}
