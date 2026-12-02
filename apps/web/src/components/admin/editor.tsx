'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { CountryPicker } from './country-picker';
import { CostFields, DocumentFields } from './structured-fields';
import {
  scholarshipInputSchema,
  type Scholarship,
  type ScholarshipInput,
} from '@scholara/shared';
const regions = [
  'AFRICA',
  'EUROPE',
  'ASIA',
  'NORTH_AMERICA',
  'SOUTH_AMERICA',
  'OCEANIA',
  'GLOBAL',
];
const initialValues: Partial<ScholarshipInput> = {
  providerType: 'UNIVERSITY',
  hostRegion: 'EUROPE',
  degreeLevels: ['MASTER'],
  fundingType: 'FULL',
  englishRequirement: 'NOT_SPECIFIED',
  status: 'DRAFT',
  source: 'MANUAL',
  coveredItems: [],
  outOfPocketItems: [],
  requiredDocuments: [],
  eligibleRegions: [],
  eligibleCountries: [],
  excludedCountries: [],
  fieldsOfStudy: [],
  tags: [],
  isRolling: false,
  openToAfricanStudents: false,
  isSample: false,
};
type Props = { initial?: Scholarship; draft?: Partial<ScholarshipInput> };
export function Editor({ initial, draft }: Props) {
  const defaults = {
    ...initialValues,
    ...(draft
      ? {
          providerType: undefined,
          hostRegion: undefined,
          fundingType: undefined,
          degreeLevels: [],
        }
      : {}),
    ...initial,
    ...draft,
  };
  const start = { ...initial, ...draft };
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [banner, setBanner] = useState(start.bannerImageUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const [hostCountry, setHostCountry] = useState(start.hostCountry ?? '');
  const [eligibleCountries, setEligibleCountries] = useState(
    start.eligibleCountries ?? [],
  );
  const [excludedCountries, setExcludedCountries] = useState(
    start.excludedCountries ?? [],
  );
  const [coveredItems, setCoveredItems] = useState<
    ScholarshipInput['coveredItems']
  >(start.coveredItems ?? []);
  const [outOfPocketItems, setOutOfPocketItems] = useState<
    ScholarshipInput['outOfPocketItems']
  >(start.outOfPocketItems ?? []);
  const [requiredDocuments, setRequiredDocuments] = useState<
    ScholarshipInput['requiredDocuments']
  >(start.requiredDocuments ?? []);
  function text(
    name: keyof ScholarshipInput,
    label: string,
    type = 'text',
    required = false,
  ) {
    const value = defaults[name];
    return (
      <label key={name}>
        {label}
        <input
          name={name}
          type={type}
          required={required}
          defaultValue={value == null ? '' : String(value)}
          step={type === 'number' ? 'any' : undefined}
          maxLength={type === 'text' ? 2048 : undefined}
        />
      </label>
    );
  }
  function select(
    name: keyof ScholarshipInput,
    label: string,
    values: readonly string[],
    multiple = false,
  ) {
    const value = defaults[name];
    return (
      <label key={name}>
        {label}
        <select
          name={name}
          required={!multiple || name === 'degreeLevels'}
          multiple={multiple}
          defaultValue={
            multiple
              ? Array.isArray(value)
                ? (value as string[])
                : []
              : String(value ?? (draft ? '' : values[0]))
          }
        >
          {!multiple && (
            <option value="">Not specified — choose after review</option>
          )}
          {values.map((v) => (
            <option key={v} value={v}>
              {v.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
        {multiple && (
          <small className="muted">
            Use Ctrl / ⌘ to select multiple values.
          </small>
        )}
      </label>
    );
  }
  function list(name: keyof ScholarshipInput, label: string) {
    const value = defaults[name];
    return (
      <label key={name}>
        {label}
        <input
          name={name}
          defaultValue={Array.isArray(value) ? value.join(', ') : ''}
          placeholder="Separate with commas"
          list={name.includes('Countries') ? 'countries' : undefined}
        />
      </label>
    );
  }
  function check(name: keyof ScholarshipInput, label: string) {
    return (
      <label key={name}>
        <span>
          <input
            type="checkbox"
            name={name}
            defaultChecked={Boolean(defaults[name])}
          />{' '}
          {label}
        </span>
      </label>
    );
  }
  async function save(status: ScholarshipInput['status']) {
    if (!hostCountry) {
      setMessage('Choose a host country from the country list.');
      return;
    }
    const form = formRef.current;
    if (!form || !form.reportValidity()) return;
    setBusy(true);
    setMessage('');
    try {
      const f = new FormData(form);
      const raw: Record<string, unknown> = Object.fromEntries(f);
      for (const k of ['degreeLevels', 'eligibleRegions']) raw[k] = f.getAll(k);
      for (const k of ['fieldsOfStudy', 'tags'])
        raw[k] = String(f.get(k) ?? '')
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean);
      raw.hostCountry = hostCountry;
      raw.eligibleCountries = eligibleCountries;
      raw.excludedCountries = excludedCountries;
      raw.coveredItems = coveredItems;
      raw.outOfPocketItems = outOfPocketItems;
      raw.requiredDocuments = requiredDocuments;
      for (const k of [
        'minGpa',
        'gpaScale',
        'maxAge',
        'minWorkExperienceYears',
        'aiConfidence',
        'intakeYear',
      ])
        raw[k] = f.get(k) === '' ? null : Number(f.get(k));
      for (const k of ['isRolling', 'openToAfricanStudents', 'isSample'])
        raw[k] = f.has(k);
      for (const k of ['englishNotes', 'sourceUrl']) raw[k] = f.get(k) || null;
      raw.deadline = f.get('deadline')
        ? new Date(String(f.get('deadline')) + 'T00:00:00.000Z').toISOString()
        : null;
      raw.bannerImageUrl = banner || null;
      raw.status = status;
      const parsed = scholarshipInputSchema.safeParse(raw);
      if (!parsed.success) {
        setMessage(
          parsed.error.issues
            .map((i) => i.path.join('.') + ': ' + i.message)
            .join(' • '),
        );
        return;
      }
      const r = await fetch(
        '/api/v1/admin/scholarships' + (initial ? '/' + initial.id : ''),
        {
          method: initial ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed.data),
        },
      );
      const result = await r.json();
      if (!r.ok) {
        setMessage(result.error?.message ?? 'Unable to save');
        return;
      }
      setMessage(
        result.cacheRefreshed
          ? 'Saved successfully.'
          : 'Saved. Public cache will refresh within 60 seconds.',
      );
      if (!initial) router.replace('/admin/scholarships/' + result.item.id);
      router.refresh();
    } catch {
      setMessage('Unable to save. Check your entries and your connection.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      ref={formRef}
      className="editor stack"
      onSubmit={(e) => {
        e.preventDefault();
        void save('DRAFT');
      }}
    >
      <fieldset>
        <legend>Core information</legend>
        {text('title', 'Scholarship title', 'text', true)}
        {text('slug', 'URL slug (lowercase-hyphenated)', 'text', true)}
        <div className="two">
          {text('providerName', 'University / organization', 'text', true)}
          {select('providerType', 'Provider type', [
            'UNIVERSITY',
            'GOVERNMENT',
            'FOUNDATION',
            'ORGANIZATION',
            'OTHER',
          ])}
          <CountryPicker
            label="Host country"
            value={hostCountry ? [hostCountry] : []}
            onChange={(v) => setHostCountry(v[0] ?? '')}
            required
          />
          {select('hostRegion', 'Host region', regions)}
        </div>
        <label>
          Summary
          <textarea
            name="summary"
            required
            maxLength={600}
            defaultValue={start.summary}
          />
        </label>
        <label>
          Description (Markdown)
          <textarea
            name="description"
            required
            style={{ minHeight: 240 }}
            defaultValue={start.description}
          />
        </label>
      </fieldset>
      <fieldset>
        <legend>Funding & financial transparency</legend>
        {select('fundingType', 'Funding type', [
          'FULL',
          'PARTIAL',
          'TUITION_ONLY',
          'STIPEND_ONLY',
        ])}
        <p className="muted">
          Leave unknown amounts blank. Confirm all costs with the provider.
        </p>
        <div className="two">
          <CostFields
            label="What is covered"
            items={coveredItems}
            onChange={setCoveredItems}
          />
          <CostFields
            label="What students pay"
            items={outOfPocketItems}
            onChange={setOutOfPocketItems}
          />
        </div>
      </fieldset>
      <fieldset>
        <legend>Eligibility</legend>
        <div className="two">
          {select(
            'degreeLevels',
            'Degree levels',
            [
              'BACHELOR',
              'MASTER',
              'PHD',
              'FELLOWSHIP',
              'POSTDOC',
              'INTERNSHIP',
            ],
            true,
          )}
          {list('fieldsOfStudy', 'Fields of study')}
          {select('englishRequirement', 'English requirement', [
            'REQUIRED',
            'WAIVED',
            'ALTERNATIVE_ACCEPTED',
            'NOT_SPECIFIED',
          ])}
          {text('englishNotes', 'English alternatives / notes')}
          {text('minGpa', 'Minimum GPA', 'number')}
          {text('gpaScale', 'GPA scale', 'number')}
          {text('maxAge', 'Maximum age', 'number')}
          {text(
            'minWorkExperienceYears',
            'Minimum work experience (years)',
            'number',
          )}
        </div>
        {check('openToAfricanStudents', 'Open to African students')}
        <div className="two">
          {select('eligibleRegions', 'Eligible regions', regions, true)}
          <CountryPicker
            label="Eligible countries"
            value={eligibleCountries}
            onChange={setEligibleCountries}
            multiple
            disabledCodes={excludedCountries}
          />
          <CountryPicker
            label="Excluded countries"
            value={excludedCountries}
            onChange={setExcludedCountries}
            multiple
            disabledCodes={eligibleCountries}
          />
        </div>
      </fieldset>
      <fieldset>
        <legend>Application</legend>
        <label>
          Deadline
          <input
            type="date"
            name="deadline"
            defaultValue={start.deadline?.slice(0, 10) ?? ''}
          />
        </label>
        {check('isRolling', 'Rolling applications (leave deadline empty)')}
        {text('officialUrl', 'Direct official application URL', 'url', true)}
        <DocumentFields
          items={requiredDocuments}
          onChange={setRequiredDocuments}
        />
      </fieldset>
      <fieldset>
        <legend>Banner & organization</legend>
        <label>
          Upload banner (JPEG / PNG / WebP, max 5MB)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              setMessage('');
              try {
                const f = new FormData();
                f.set('image', file);
                const r = await fetch('/api/v1/admin/banners', {
                  method: 'POST',
                  body: f,
                });
                const data = await r.json();
                if (!r.ok)
                  throw new Error(data.error?.message ?? 'Upload failed');
                setBanner(data.url);
              } catch (err) {
                setMessage(
                  err instanceof Error ? err.message : 'Upload failed',
                );
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>
        <label>
          Banner URL
          <input
            type="url"
            value={banner}
            onChange={(e) => setBanner(e.target.value)}
          />
        </label>
        {list('tags', 'Tags')}
        {check('isSample', 'Fictional sample — display prominent demo labels')}
      </fieldset>
      <fieldset>
        <legend>Editorial provenance</legend>
        <div className="two">
          {select('source', 'Source', [
            'MANUAL',
            'AI_MAGIC_PASTE',
            'AI_PIPELINE',
          ])}
          {text('sourceUrl', 'Source URL', 'url')}
          {text('intakeYear', 'Intake year (blank if unknown)', 'number')}
          {text(
            'aiConfidence',
            'AI confidence (0–1; blank for manual)',
            'number',
          )}
          {select('status', 'Current / target status', [
            'DRAFT',
            'PENDING_REVIEW',
            'PUBLISHED',
            'ARCHIVED',
          ])}
        </div>
        <p className="muted">
          Link verification and publish timestamps are managed by the server. AI
          drafts require review before publishing.
        </p>
      </fieldset>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <div className="editor-bar">
        {initial && (
          <button
            type="button"
            className="danger"
            disabled={busy || uploading}
            onClick={async () => {
              if (
                !window.confirm(
                  'Permanently delete this scholarship and its related records?',
                )
              )
                return;
              setBusy(true);
              try {
                const r = await fetch(
                  '/api/v1/admin/scholarships/' + initial.id,
                  { method: 'DELETE' },
                );
                if (!r.ok) throw new Error();
                router.push('/admin/scholarships');
                router.refresh();
              } catch {
                setMessage('Delete failed. Administrator access is required.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Delete
          </button>
        )}
        <button
          className="secondary"
          type="submit"
          disabled={busy || uploading}
        >
          Save draft
        </button>
        <button
          className="secondary"
          type="button"
          disabled={busy || uploading}
          onClick={() =>
            void save(
              String(
                new FormData(formRef.current!).get('status'),
              ) as ScholarshipInput['status'],
            )
          }
        >
          Save selected status
        </button>
        <button
          type="button"
          disabled={busy || uploading}
          onClick={() => void save('PUBLISHED')}
        >
          {busy ? 'Saving…' : 'Publish →'}
        </button>
      </div>
    </form>
  );
}
