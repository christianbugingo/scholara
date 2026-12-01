'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export function LoginForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        const f = new FormData(e.currentTarget);
        try {
          const r = await fetch('/api/v1/admin/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(f)),
          });
          if (!r.ok) {
            setError(
              r.status === 429
                ? 'Too many attempts. Please wait before retrying.'
                : 'Unable to sign in. Check your credentials.',
            );
            return;
          }
          router.push('/admin');
          router.refresh();
        } catch {
          setError('Service unavailable. Please try again.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Email
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={256}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in →'}</button>
    </form>
  );
}
