import AuthForm from "../components/AuthForm";

export const metadata = { title: "Log in · DSA AI Coach" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
