import { zodResolver } from "@hookform/resolvers/zod";
import {
  loginInputSchema,
  registerInputSchema,
  type LoginInput,
  type PublicUser,
  type RegisterInput,
} from "@lifequest/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, LoaderCircle, ShieldAlert } from "lucide-react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/lib/http-client";
import { safeAuthDestination } from "../auth-navigation";
import { authApi, authKeys } from "../api/auth-api";

type AuthFormProps = {
  mode: "login" | "register";
};

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiClientError)) {
    return "暂时无法连接任务终端，请稍后再试。";
  }

  const messages = {
    EMAIL_ALREADY_EXISTS: "这个邮箱已经建立过账号，请直接登录。",
    INVALID_CREDENTIALS: "邮箱或密码不正确，请重新输入。",
    RATE_LIMITED: "尝试次数过多，请稍后再试。",
    VALIDATION_ERROR: "提交的信息不符合要求，请检查后重试。",
  } as const;

  return error.code in messages
    ? messages[error.code as keyof typeof messages]
    : "任务终端暂时无法处理请求，请稍后再试。";
}

function AuthError({ error }: { error: unknown }) {
  if (!error) return null;

  return (
    <Alert className="auth-alert" variant="destructive">
      <ShieldAlert aria-hidden="true" />
      <AlertTitle>访问未完成</AlertTitle>
      <AlertDescription>{errorMessage(error)}</AlertDescription>
    </Alert>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p className="field-error" id={id} role="alert">
      {message}
    </p>
  );
}

function LoginForm() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: { email: "", password: "" },
  });
  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (user: PublicUser) => {
      queryClient.setQueryData(authKeys.currentUser, user);
      void navigate(safeAuthDestination(location.state), { replace: true });
    },
  });

  return (
    <form
      className="auth-form"
      onSubmit={form.handleSubmit((input) => mutation.mutate(input))}
      noValidate
    >
      <div className="field-stack">
        <Label htmlFor="email">邮箱</Label>
        <Input
          autoComplete="username"
          id="email"
          type="email"
          aria-invalid={Boolean(form.formState.errors.email)}
          aria-describedby={
            form.formState.errors.email ? "email-error" : undefined
          }
          placeholder="explorer@example.com"
          {...form.register("email")}
        />
        <FieldError
          id="email-error"
          message={form.formState.errors.email?.message}
        />
      </div>
      <div className="field-stack">
        <Label htmlFor="password">密码</Label>
        <Input
          autoComplete="current-password"
          id="password"
          type="password"
          aria-invalid={Boolean(form.formState.errors.password)}
          aria-describedby={
            form.formState.errors.password ? "password-error" : undefined
          }
          placeholder="输入你的访问口令"
          {...form.register("password")}
        />
        <FieldError
          id="password-error"
          message={form.formState.errors.password?.message}
        />
      </div>
      <AuthError error={mutation.error} />
      <Button
        className="auth-submit"
        disabled={mutation.isPending}
        size="lg"
        type="submit"
      >
        {mutation.isPending ? (
          <>
            <LoaderCircle className="spin" aria-hidden="true" />
            正在验证…
          </>
        ) : (
          <>
            进入控制台
            <ArrowRight aria-hidden="true" />
          </>
        )}
      </Button>
      {mutation.isPending ? (
        <p className="sr-only" role="status">
          正在验证账号
        </p>
      ) : null}
    </form>
  );
}

function RegisterForm() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerInputSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const mutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (user: PublicUser) => {
      queryClient.setQueryData(authKeys.currentUser, user);
      void navigate(safeAuthDestination(location.state), { replace: true });
    },
  });

  return (
    <form
      className="auth-form"
      onSubmit={form.handleSubmit((input) => mutation.mutate(input))}
      noValidate
    >
      <div className="field-stack">
        <Label htmlFor="name">昵称</Label>
        <Input
          autoComplete="nickname"
          id="name"
          aria-invalid={Boolean(form.formState.errors.name)}
          aria-describedby={
            form.formState.errors.name ? "name-error" : undefined
          }
          placeholder="你希望被如何称呼"
          {...form.register("name")}
        />
        <FieldError
          id="name-error"
          message={form.formState.errors.name?.message}
        />
      </div>
      <div className="field-stack">
        <Label htmlFor="email">邮箱</Label>
        <Input
          autoComplete="username"
          id="email"
          type="email"
          aria-invalid={Boolean(form.formState.errors.email)}
          aria-describedby={
            form.formState.errors.email ? "email-error" : undefined
          }
          placeholder="explorer@example.com"
          {...form.register("email")}
        />
        <FieldError
          id="email-error"
          message={form.formState.errors.email?.message}
        />
      </div>
      <div className="field-stack">
        <Label htmlFor="password">密码</Label>
        <Input
          autoComplete="new-password"
          id="password"
          type="password"
          aria-invalid={Boolean(form.formState.errors.password)}
          aria-describedby={
            form.formState.errors.password ? "password-error" : "password-hint"
          }
          placeholder="至少 10 位，包含大小写、数字和符号"
          {...form.register("password")}
        />
        <p className="field-hint" id="password-hint">
          至少 10 位，包含大小写字母、数字和特殊字符。
        </p>
        <FieldError
          id="password-error"
          message={form.formState.errors.password?.message}
        />
      </div>
      <AuthError error={mutation.error} />
      <Button
        className="auth-submit"
        disabled={mutation.isPending}
        size="lg"
        type="submit"
      >
        {mutation.isPending ? (
          <>
            <LoaderCircle className="spin" aria-hidden="true" />
            正在创建…
          </>
        ) : (
          <>
            创建账号
            <ArrowRight aria-hidden="true" />
          </>
        )}
      </Button>
      {mutation.isPending ? (
        <p className="sr-only" role="status">
          正在建立账号
        </p>
      ) : null}
    </form>
  );
}

export function AuthForm({ mode }: AuthFormProps) {
  return mode === "login" ? <LoginForm /> : <RegisterForm />;
}
