import { AuthForm } from "../components/auth-form";
import { AuthPageLayout } from "../components/auth-page-layout";

export function LoginPage() {
  return (
    <AuthPageLayout mode="login">
      <AuthForm mode="login" />
    </AuthPageLayout>
  );
}
