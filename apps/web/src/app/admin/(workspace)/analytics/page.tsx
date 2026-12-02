import { adminApi } from '@/lib/admin';
export default async function Analytics() {
  const data = await adminApi<{
    statuses: { status: string; _count: number }[];
    events: { type: string; _count: number }[];
    windowDays: number;
  }>('/analytics');
  return (
    <>
      <h1>Analytics</h1>
      <p className="muted">
        Anonymous events over the last {data.windowDays} days. Views and
        official portal clicks are recorded without student identifiers.
      </p>
      <div className="grid">
        {['VIEW', 'OUTBOUND_CLICK', 'BOOKMARK'].map((type) => (
          <article className="card" key={type}>
            <p>{type.replaceAll('_', ' ')}</p>
            <h2>{data.events.find((e) => e.type === type)?._count ?? 0}</h2>
          </article>
        ))}
      </div>
    </>
  );
}
