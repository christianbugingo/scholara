import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { apiUrl } from './api';
export type Admin = { id: string; email: string; role: 'ADMIN' | 'EDITOR' };
export async function adminApi<T>(path: string): Promise<T> {
  const token = (await cookies()).get('scholara_admin')?.value;
  if (!token) redirect('/admin/login');
  const r = await fetch(`${apiUrl()}/api/v1/admin${path}`, {
    headers: { Cookie: `scholara_admin=${token}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 401) redirect('/admin/login');
  if (!r.ok) {
    console.error('Admin API request failed', {
      path,
      status: r.status,
      requestId: r.headers.get('X-Request-Id'),
    });
    throw new Error(
      `Admin service is unavailable (HTTP ${r.status}). Please try again.`,
    );
  }
  return r.json() as Promise<T>;
}
export async function requireSession() {
  return (await adminApi<{ admin: Admin }>('/auth/me')).admin;
}
