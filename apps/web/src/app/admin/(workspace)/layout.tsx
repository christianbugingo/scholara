import Link from 'next/link';
import { requireSession } from '@/lib/admin';
import { Logout } from '@/components/admin/logout';
export default async function Workspace({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireSession();
  return (
    <div className="admin">
      <aside className="sidebar">
        <Link href="/admin" className="brand">
          scholara✳
        </Link>
        <p>Publishing workspace</p>
        <nav aria-label="Administration">
          {[
            ['/admin', 'Overview'],
            ['/admin/scholarships', 'Scholarships'],
            ['/admin/moderation', 'Moderation'],
            ...(admin.role === 'ADMIN'
              ? [['/admin/ingestion', 'Ingestion']]
              : []),
            ['/admin/settings', 'Settings'],
            ['/admin/analytics', 'Analytics'],
            ['/', 'View site ↗'],
          ].map(([url, label]) => (
            <Link href={url} key={url}>
              {label}
            </Link>
          ))}
        </nav>
        <p>{admin.email}</p>
        <Logout />
      </aside>
      <main>{children}</main>
    </div>
  );
}
