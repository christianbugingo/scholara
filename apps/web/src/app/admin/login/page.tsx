import { LoginForm } from '@/components/admin/login-form';
export default function Login() {
  return (
    <main className="card login">
      <p className="brand">scholara✳</p>
      <h1>Welcome back.</h1>
      <p className="muted">Sign in to your publishing workspace.</p>
      <LoginForm />
    </main>
  );
}
