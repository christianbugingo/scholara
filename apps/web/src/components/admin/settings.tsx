'use client';
import { useState } from 'react';
export function Settings({ initial }: { initial: boolean }) {
  const [enabled, setEnabled] = useState(initial);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const r = await fetch('/api/v1/admin/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ autoPublish: enabled }),
          });
          setMessage(
            r.ok
              ? 'Settings saved.'
              : 'Unable to save. Administrator access is required.',
          );
        } catch {
          setMessage('Service unavailable');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        <span>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />{' '}
          Automatically publish AI pipeline items
        </span>
      </label>
      <p className="muted">
        Default: off. AI items wait in the moderation queue unless this is
        enabled and their official link passes verification. Magic Paste always
        requires human review.
      </p>
      <button disabled={busy}>Save settings</button>
      <p role="status">{message}</p>
    </form>
  );
}
