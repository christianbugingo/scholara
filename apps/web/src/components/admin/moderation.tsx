'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Scholarship } from '@scholara/shared';
export function Moderation({ items }: { items: Scholarship[] }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const router = useRouter();
  async function act(path: string, body?: unknown) {
    setBusy(true);
    try {
      const r = await fetch('/api/v1/admin/moderation/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!r.ok) throw new Error();
      setMessage('Queue updated.');
      setIds([]);
      router.refresh();
    } catch {
      setMessage('Unable to moderate. Administrator access is required.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <p role="status">{message}</p>
      <button
        disabled={busy || !ids.length}
        onClick={() => void act('bulk-approve', { ids })}
      >
        Approve selected ({ids.length})
      </button>
      {items.length === 0 && (
        <p className="card">No scholarships awaiting review.</p>
      )}
      {items.map((s) => (
        <article className="card" key={s.id}>
          <label>
            <span>
              <input
                type="checkbox"
                checked={ids.includes(s.id)}
                onChange={() =>
                  setIds((v) =>
                    v.includes(s.id)
                      ? v.filter((x) => x !== s.id)
                      : [...v, s.id],
                  )
                }
              />{' '}
              {s.title}
            </span>
          </label>
          <p>{s.summary}</p>
          <div className="row">
            <Link href={'/admin/scholarships/' + s.id}>
              Review all fields →
            </Link>
            <button disabled={busy} onClick={() => void act(s.id + '/approve')}>
              Approve
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void act(s.id + '/reject')}
            >
              Return to draft
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
