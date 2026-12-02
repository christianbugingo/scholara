'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export type Source = {
  id: string;
  type: 'RSS' | 'SCRAPER';
  name: string;
  url: string;
  enabled: boolean;
  lastRunAt: string | null;
};
export function IngestionSources({ sources }: { sources: Source[] }) {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function change(path: string, method: string, body?: unknown) {
    setBusy(true);
    setMessage('');
    try {
      const r = await fetch('/api/v1/admin/ingestion/sources' + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!r.ok) throw new Error();
      setMessage('Sources saved.');
      router.refresh();
      return true;
    } catch {
      setMessage(
        'Unable to save. Check the URL, duplicate sources and administrator access.',
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const target = e.currentTarget;
          const f = new FormData(target);
          if (
            await change('', 'POST', {
              name: f.get('name'),
              type: f.get('type'),
              url: f.get('url'),
              enabled: f.has('enabled'),
            })
          )
            target.reset();
        }}
      >
        <h2>Add ingestion source</h2>
        <label>
          Source name
          <input name="name" required maxLength={160} />
        </label>
        <label>
          Source type
          <select name="type">
            <option value="RSS">RSS / Atom feed</option>
            <option value="SCRAPER">Scholarship page or listing</option>
          </select>
        </label>
        <label>
          Source URL
          <input name="url" type="url" required />
        </label>
        <label>
          <span>
            <input type="checkbox" name="enabled" /> Enable this source
          </span>
        </label>
        <button disabled={busy}>Add source</button>
      </form>
      <p role="status">{message}</p>
      {sources.map((s) => (
        <form
          className="card stack"
          key={s.id}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            await change('/' + s.id, 'PUT', {
              name: f.get('name'),
              type: f.get('type'),
              url: f.get('url'),
              enabled: f.has('enabled'),
            });
          }}
        >
          <label>
            Source name
            <input name="name" defaultValue={s.name} required />
          </label>
          <label>
            Source type
            <select name="type" defaultValue={s.type}>
              <option value="RSS">RSS / Atom feed</option>
              <option value="SCRAPER">Scholarship page or listing</option>
            </select>
          </label>
          <label>
            Source URL
            <input name="url" type="url" defaultValue={s.url} required />
          </label>
          <label>
            <span>
              <input
                name="enabled"
                type="checkbox"
                defaultChecked={s.enabled}
              />{' '}
              Enabled
            </span>
          </label>
          <p>
            Last run:{' '}
            {s.lastRunAt
              ? new Date(s.lastRunAt).toLocaleString()
              : 'Not run yet'}
          </p>
          <div className="row">
            <button disabled={busy}>Save source</button>
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Delete this ingestion source? Run history is retained.',
                  )
                )
                  void change('/' + s.id, 'DELETE');
              }}
            >
              Delete source
            </button>
          </div>
        </form>
      ))}
    </div>
  );
}
