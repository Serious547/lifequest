import type { PublicUser } from "@lifequest/shared";
import { ArrowUpRight, CircleDashed, Trophy } from "lucide-react";
import { useOutletContext } from "react-router";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function DashboardPage() {
  const user = useOutletContext<PublicUser>();

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">MISSION CONTROL / TODAY</p>
          <h1>今日任务</h1>
          <p>{user.name}，欢迎返回控制台。</p>
        </div>
        <div className="level-chip">
          <Trophy aria-hidden="true" />
          <span>
            <small>当前等级</small>LV.{user.level}
          </span>
          <span>
            <small>累计经验</small>
            {user.totalXp} XP
          </span>
        </div>
      </header>
      <Card className="empty-mission">
        <CardHeader>
          <span className="empty-icon">
            <CircleDashed aria-hidden="true" />
          </span>
          <p className="access-code">NEXT MODULE / GOALS & TASKS</p>
          <CardTitle role="heading" aria-level={2}>
            任务舱正在接入
          </CardTitle>
          <CardDescription>
            下一阶段会加入目标和任务，让你把长期方向拆成每天可以完成的行动。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>
            <ArrowUpRight aria-hidden="true" />{" "}
            当前阶段已完成：身份认证、安全会话与个人数据读取。
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
