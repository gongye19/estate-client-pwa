import { authEnabled } from "@/lib/auth-config";
import { LoginForm } from "@/components/login-form";
import { LegacyLogin } from "@/components/legacy-login";
export const dynamic = "force-dynamic";
export default function LoginPage() {
  return authEnabled() ? <LoginForm /> : <LegacyLogin />;
}
