import Link from 'next/link';
import { countryName } from '@scholara/shared';
import { adminApi } from '@/lib/admin';
import type { ScholarshipPage } from '@scholara/shared';
export default async function Scholarships({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const p = await searchParams;
  const q = new URLSearchParams();
  if (p.status) q.set('status', p.status);
  if (p.page) q.set('page', p.page);
  const data = await adminApi<ScholarshipPage>('/scholarships?' + q);
  return (
    <div className="stack">
      <div className="row">
        <h1>Scholarships</h1>
        <Link className="button" href="/admin/scholarships/new">
          + Add new
        </Link>
      </div>
      <form className="search">
        <label>
          Status
          <select name="status" defaultValue={p.status ?? ''}>
            <option value="">All statuses</option>
            {['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button>Filter</button>
      </form>
      <p>{data.total} listings</p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Country</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link href={'/admin/scholarships/' + s.id}>{s.title}</Link>
                  {s.isSample && <p className="badge sample">FAKE SAMPLE</p>}
                </td>
                <td>{s.status}</td>
                <td>{countryName(s.hostCountry)}</td>
                <td>{new Date(s.updatedAt).toLocaleDateString('en-GB')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.total > data.page * data.limit && (
        <Link
          href={
            '?' +
            new URLSearchParams({
              ...Object.fromEntries(q),
              page: String(data.page + 1),
            })
          }
        >
          Next page →
        </Link>
      )}
    </div>
  );
}
