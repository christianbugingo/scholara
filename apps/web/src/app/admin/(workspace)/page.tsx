import Link from 'next/link';
import { adminApi } from '@/lib/admin';
export default async function Dashboard() {
  const data = await adminApi<{
    statuses: { status: string; _count: number }[];
  }>('/analytics');
  return (
    <div className="stack">
      <p className="eyebrow">Your publishing desk</p>
      <h1>Make opportunity accessible.</h1>
      <p className="muted">
        Create clear, useful scholarship listings. Review every requirement
        before you publish.
      </p>
      <div className="grid">
        {data.statuses.map((s) => (
          <div className="card" key={s.status}>
            <p>{s.status.replaceAll('_', ' ')}</p>
            <h2>{s._count}</h2>
          </div>
        ))}
      </div>
      <p>
        <Link className="button" href="/admin/scholarships/new">
          + Create scholarship
        </Link>
      </p>
      <div className="notice">
        Phase 1: manual publishing is ready. AI ingestion and student accounts
        arrive in later phases.
      </div>
    </div>
  );
}
