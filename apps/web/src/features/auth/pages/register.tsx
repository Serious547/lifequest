import { AuthForm } from "../components/auth-form";
import { AuthPageLayout } from "../components/auth-page-layout";

export function RegisterPage() {
  return (
    <AuthPageLayout mode="register">
      <AuthForm mode="register" />
    </AuthPageLayout>
  );
}
