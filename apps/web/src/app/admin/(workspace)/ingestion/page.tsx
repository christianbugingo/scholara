import { notFound } from 'next/navigation';
import { adminApi, requireSession } from '@/lib/admin';
import {
  IngestionSources,
  type Source,
} from '@/components/admin/ingestion-sources';
type Run = {
  id: string;
  source: { name: string } | null;
  startedAt: string;
  finishedAt: string | null;
  fetched: number;
  extracted: number;
  duplicates: number;
  failed: number;
  errors: { code: string; item: number }[];
};
export default async function Ingestion() {
  if ((await requireSession()).role !== 'ADMIN') notFound();
  const [sources, runs] = await Promise.all([
    adminApi<Source[]>('/ingestion/sources'),
    adminApi<Run[]>('/ingestion/runs'),
  ]);
  return (
    <>
      <h1>Ingestion sources & run history</h1>
      <p>
        New sources are disabled by default. Jobs respect robots.txt and process
        a bounded batch. AI items go to moderation unless auto-publishing is
        enabled and the official link succeeds.
      </p>
      <IngestionSources sources={sources} />
      <h2>Latest runs</h2>
      {runs.length ? (
        runs.map((r) => (
          <article key={r.id} className="card">
            <h3>{r.source?.name ?? 'Deleted source'}</h3>
            <p>
              {new Date(r.startedAt).toLocaleString('en-GB', {
                timeZone: 'UTC',
              })}{' '}
              UTC · {r.finishedAt ? 'Finished' : 'Interrupted / running'}
            </p>
            <p>
              Fetched {r.fetched} · Extracted {r.extracted} · Duplicates{' '}
              {r.duplicates} · Failed {r.failed}
            </p>
            {r.errors.length > 0 && (
              <ul>
                {r.errors.map((e, i) => (
                  <li key={i}>
                    {e.code} (item {e.item + 1})
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))
      ) : (
        <p>No ingestion runs yet.</p>
      )}
    </>
  );
}
