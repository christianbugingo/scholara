'use client';
import { useState } from 'react';
import { scholarshipFields, z, type ScholarshipInput } from '@scholara/shared';
import { Editor } from './editor';
const responseSchema = z.object({
  draft: scholarshipFields.partial(),
  warnings: z.array(z.string()),
  missing: z.array(z.string()),
  confidence: z.number(),
});
export function MagicEditor() {
  const [mode, setMode] = useState('url');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<Partial<ScholarshipInput>>();
  const [version, setVersion] = useState(0);
  return (
    <>
      <details className="card" open>
        <summary>AI Magic Paste</summary>
        <p>
          Extract a draft from an official source. This replaces unsaved editor
          fields and never saves or publishes automatically. Review every
          requirement and unknown field.
        </p>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            setBusy(true);
            setMessage('');
            try {
              const body =
                mode === 'url'
                  ? { url: form.get('url') }
                  : {
                      text: form.get('text'),
                      sourceUrl: form.get('sourceUrl'),
                    };
              const response = await fetch('/api/v1/admin/ai/magic-paste', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              });
              if (!response.ok) {
                setMessage(
                  response.status === 422
                    ? 'The source needs manual entry or clearer evidence. Extraction was rejected.'
                    : response.status === 429
                      ? 'Please wait before another extraction.'
                      : 'Unable to extract. Check the source and configured AI provider.',
                );
                return;
              }
              const data = responseSchema.parse(await response.json());
              setDraft(data.draft);
              setVersion((v) => v + 1);
              setMessage(
                `Draft ready for review. Confidence: ${Math.round(data.confidence * 100)}%. Not specified: ${data.missing.join(', ') || 'none'}. ${data.warnings.join('. ')}`,
              );
            } catch {
              setMessage(
                'Unable to extract. Please try again or enter the scholarship manually.',
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Source format
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="url">Official page URL</option>
              <option value="text">Pasted source text</option>
            </select>
          </label>
          {mode === 'url' ? (
            <label>
              Page URL
              <input name="url" type="url" required />
            </label>
          ) : (
            <>
              <label>
                Original source URL
                <input name="sourceUrl" type="url" required />
              </label>
              <label>
                Source text
                <textarea
                  name="text"
                  minLength={40}
                  maxLength={60000}
                  required
                  rows={8}
                />
              </label>
            </>
          )}
          <button disabled={busy}>
            {busy ? 'Extracting…' : 'Extract and replace editor'}
          </button>
          <p role="status" aria-live="polite">
            {message}
          </p>
        </form>
      </details>
      <Editor key={version} draft={draft} />
    </>
  );
}
