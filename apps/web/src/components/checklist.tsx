'use client';
import { useEffect, useState } from 'react';
import type { ScholarshipInput } from '@scholara/shared';
export function Checklist({
  id,
  documents,
}: {
  id: string;
  documents: ScholarshipInput['requiredDocuments'];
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
      <p className="muted">
        Saved in this browser. {completed.length}/{documents.length} ready.
      </p>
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
