'use client';
import { useEffect, useState } from 'react';
import type { ScholarshipInput } from '@scholara/shared';
export function Checklist({
  id,
  documents,
  slug,
  track = false,
}: {
  id: string;
  documents: ScholarshipInput['requiredDocuments'];
  slug?: string;
  track?: boolean;
}) {
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const validKeys = new Set(documents.map((d) => d.key));
  const completed = done.filter((key) => validKeys.has(key));
  useEffect(() => {
    try {
      const v: unknown = JSON.parse(
        localStorage.getItem('scholara-checklist-' + id) ?? '[]',
      );
      if (Array.isArray(v) && v.every((x) => typeof x === 'string')) setDone(v);
    } catch {
      /* Storage can be unavailable. */
    }
    setReady(true);
  }, [id]);
  useEffect(() => {
    if (!track || !slug) return;
    const record = (type: 'VIEW' | 'OUTBOUND_CLICK') => {
      void fetch(
        '/api/v1/scholarships/' + encodeURIComponent(slug) + '/events',
        {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type }),
          keepalive: true,
        },
      ).catch(() => undefined);
    };
    record('VIEW');
    const clicked = (event: MouseEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest('a[data-official-link]')
          : null;
      if (target?.getAttribute('data-scholarship-slug') === slug)
        record('OUTBOUND_CLICK');
    };
    document.addEventListener('click', clicked);
    return () => document.removeEventListener('click', clicked);
  }, [slug, track]);
  function toggle(key: string) {
    const next = done.includes(key)
      ? done.filter((k) => k !== key)
      : [...done, key];
    setDone(next);
    try {
      localStorage.setItem('scholara-checklist-' + id, JSON.stringify(next));
    } catch {
      /* Checklist remains usable for this session. */
    }
  }
  return (
    <div className="checklist">
      {documents.length > 0 ? (
        <>
          <p className="muted">
            Saved in this browser. {completed.length}/{documents.length} ready.
          </p>
          <progress
            aria-label="Document checklist progress"
            max={documents.length}
            value={completed.length}
          />
        </>
      ) : (
        <p className="muted">
          Checklist: Not specified — check the official site.
        </p>
      )}
      {documents.map((d) => (
        <label key={d.key}>
          <input
            type="checkbox"
            disabled={!ready}
            checked={done.includes(d.key)}
            onChange={() => toggle(d.key)}
          />
          <span>
            {d.label} {d.required ? '(required)' : '(optional)'}
            {d.notes && <small> — {d.notes}</small>}
          </span>
        </label>
      ))}
    </div>
  );
}
