'use client';
import { useRouter } from 'next/navigation';
export function Logout() {
  const router = useRouter();
  return (
    <button
      className="secondary"
      onClick={async () => {
        const r = await fetch('/api/v1/admin/auth/logout', { method: 'POST' });
        if (r.ok) {
          router.push('/admin/login');
          router.refresh();
        }
      }}
    >
      Sign out
    </button>
  );
}
