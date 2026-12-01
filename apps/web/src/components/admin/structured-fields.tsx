'use client';
import type { ScholarshipInput } from '@scholara/shared';
type Cost = ScholarshipInput['coveredItems'][number];
type Document = ScholarshipInput['requiredDocuments'][number];
const categories: Cost['category'][] = [
  'TUITION',
  'STIPEND',
  'APPLICATION_FEE',
  'VISA',
  'HEALTH_INSURANCE',
  'FLIGHTS',
  'ACCOMMODATION',
  'OTHER',
];
export function CostFields({
  label,
  items,
  onChange,
}: {
  label: string;
  items: Cost[];
  onChange: (items: Cost[]) => void;
}) {
  function update(index: number, patch: Partial<Cost>) {
    onChange(
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }
  return (
    <div className="stack" role="group" aria-label={label}>
      <h3>{label}</h3>
      {items.length === 0 && <p className="muted">No items specified.</p>}
      {items.map((item, i) => (
        <div className="card stack" key={i}>
          <label>
            Category
            <select
              value={item.category}
              onChange={(e) =>
                update(i, { category: e.target.value as Cost['category'] })
              }
            >
              {categories.map((c) => (
                <option value={c} key={c}>
                  {c.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </label>
          <label>
            Item label
            <input
              required
              maxLength={200}
              value={item.label}
              onChange={(e) => update(i, { label: e.target.value })}
            />
          </label>
          <div className="two">
            <label>
              Amount (leave blank if unknown)
              <input
                type="number"
                min={0}
                step="any"
                value={item.amount ?? ''}
                onChange={(e) =>
                  update(i, {
                    amount:
                      e.target.value === '' ? null : Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Currency
              <input
                placeholder="e.g. USD"
                maxLength={3}
                pattern="[A-Z]{3}"
                value={item.currency ?? ''}
                onChange={(e) =>
                  update(i, { currency: e.target.value.toUpperCase() || null })
                }
              />
            </label>
          </div>
          <label>
            Cost notes
            <textarea
              maxLength={2000}
              value={item.notes ?? ''}
              onChange={(e) => update(i, { notes: e.target.value || null })}
            />
          </label>
          <button
            type="button"
            className="secondary"
            onClick={() => onChange(items.filter((_, index) => i !== index))}
          >
            Remove item {i + 1}
          </button>
        </div>
      ))}
      <button
        className="secondary"
        type="button"
        disabled={items.length >= 50}
        onClick={() =>
          onChange([
            ...items,
            { category: 'OTHER', label: '', amount: null, currency: null },
          ])
        }
      >
        + Add item to {label.toLowerCase()}
      </button>
    </div>
  );
}
export function DocumentFields({
  items,
  onChange,
}: {
  items: Document[];
  onChange: (items: Document[]) => void;
}) {
  function update(index: number, patch: Partial<Document>) {
    onChange(
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }
  return (
    <div className="stack" role="group" aria-label="Required documents">
      <h3>Document checklist</h3>
      {items.length === 0 && <p className="muted">No documents specified.</p>}
      {items.map((item, i) => (
        <div className="card stack" key={item.key}>
          <label>
            Document name
            <input
              required
              maxLength={200}
              value={item.label}
              onChange={(e) => update(i, { label: e.target.value })}
            />
          </label>
          <label>
            <span>
              <input
                type="checkbox"
                checked={item.required}
                onChange={(e) => update(i, { required: e.target.checked })}
              />{' '}
              Required for application
            </span>
          </label>
          <label>
            Document notes
            <textarea
              maxLength={2000}
              value={item.notes ?? ''}
              onChange={(e) =>
                update(i, { notes: e.target.value || undefined })
              }
            />
          </label>
          <button
            className="secondary"
            type="button"
            onClick={() => onChange(items.filter((_, index) => i !== index))}
          >
            Remove document {i + 1}
          </button>
        </div>
      ))}
      <button
        className="secondary"
        type="button"
        disabled={items.length >= 50}
        onClick={() =>
          onChange([
            ...items,
            { key: 'doc-' + crypto.randomUUID(), label: '', required: true },
          ])
        }
      >
        + Add document
      </button>
    </div>
  );
}
