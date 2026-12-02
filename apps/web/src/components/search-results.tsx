import Link from 'next/link';
import {
  countries,
  countryName,
  countrySlug,
  degreeOptions,
  fundingLabels,
  englishLabels,
  type ScholarshipFilters,
} from '@scholara/shared';
import { getScholarships, publicApi } from '@/lib/api';
import {
  parseSearch,
  apiQuery,
  searchQuery,
  fundingOptions,
  englishOptions,
  type SearchParams,
} from '@/lib/search';
export async function SearchResults({
  params,
  base = '/scholarships',
  locked = {},
}: {
  params: SearchParams;
  base?: string;
  locked?: Partial<ScholarshipFilters>;
}) {
  const { filters: f, query, error } = parseSearch(params, locked);
  let data;
  let facets:
    | {
        hostCountries: { hostCountry: string; _count: number }[];
        fundingTypes: { fundingType: string; _count: number }[];
        degreeLevels: Record<string, number>;
      }
    | undefined;
  let unavailable = false;
  try {
    const result = await Promise.all([
      getScholarships('?' + apiQuery(f)),
      publicApi<NonNullable<typeof facets>>(
        '/meta/filters?' + apiQuery(f),
      ).catch(() => undefined),
    ]);
    data = result[0];
    facets = result[1];
  } catch {
    unavailable = true;
  }
  const toggle = new URLSearchParams(query);
  toggle.delete('page');
  if (f.openToAfricanStudents === 'true')
    toggle.delete('openToAfricanStudents');
  else toggle.set('openToAfricanStudents', 'true');
  function field(
    name: string,
    label: string,
    options: readonly { slug: string; label: string }[],
    current?: string,
    disabled = false,
  ) {
    return (
      <label>
        {label}
        <select name={name} defaultValue={current ?? ''} disabled={disabled}>
          <option value="">Any {label.toLowerCase()}</option>
          {options.map((o) => (
            <option key={o.slug} value={o.slug}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section id="opportunities" className="stack">
      <form action={base} className="filter-panel">
        <label className="search-query">
          Search scholarships
          <input
            type="search"
            name="q"
            defaultValue={f.q ?? ''}
            placeholder="Subject, university or award"
            maxLength={200}
          />
        </label>
        {field(
          'hostCountry',
          'Host country',
          countries.map((c) => ({
            slug: c.slug,
            label:
              c.name +
              (facets
                ? ' (' +
                  (facets.hostCountries.find(
                    (row) => row.hostCountry === c.code,
                  )?._count ?? 0) +
                  ')'
                : ''),
          })),
          f.hostCountry ? countrySlug(f.hostCountry) : undefined,
          !!locked.hostCountry,
        )}
        {field(
          'degreeLevel',
          'Degree level',
          degreeOptions,
          degreeOptions.find((v) => v.value === f.degreeLevel)?.slug,
          !!locked.degreeLevel,
        )}
        {field(
          'fundingType',
          'Funding type',
          fundingOptions,
          fundingOptions.find((v) => v.value === f.fundingType)?.slug,
        )}
        {field(
          'englishRequirement',
          'IELTS / English proof',
          englishOptions,
          englishOptions.find((v) => v.value === f.englishRequirement)?.slug,
        )}
        {field(
          'deadlineWindow',
          'Deadline',
          [
            { slug: 'closing-soon', label: 'Closing soon (14 days)' },
            { slug: 'open', label: 'Open applications' },
            { slug: 'next-3-months', label: 'Next 3 months' },
          ],
          f.deadlineWindow,
        )}
        {field(
          'nationality',
          'Your nationality',
          countries.map((c) => ({ slug: c.slug, label: c.name })),
          f.nationality ? countrySlug(f.nationality) : undefined,
        )}
        {field(
          'sort',
          'Sort',
          [
            { slug: 'newest', label: 'Newest first' },
            { slug: 'deadline', label: 'Deadline first' },
          ],
          f.sort,
        )}
        <label className="toggle-field">
          <span>
            <input
              name="openToAfricanStudents"
              type="checkbox"
              value="true"
              defaultChecked={f.openToAfricanStudents === 'true'}
            />{' '}
            Open to African Students
          </span>
        </label>
        <div className="row">
          <button>Find opportunities ↗</button>
          <Link href={base}>Clear filters</Link>
        </div>
      </form>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <h2>{data ? `${data.total} scholarships` : 'Explore scholarships'}</h2>
        <Link
          className={
            'button ' + (f.openToAfricanStudents === 'true' ? '' : 'secondary')
          }
          aria-label={
            'Open to African Students — ' +
            (f.openToAfricanStudents === 'true'
              ? 'enabled, turn off'
              : 'disabled, turn on')
          }
          href={base + '?' + toggle + '#opportunities'}
        >
          Open to African Students{' '}
          {f.openToAfricanStudents === 'true' ? '✓' : '→'}
        </Link>
      </div>
      {unavailable ? (
        <p role="status" className="notice">
          Scholarship listings are temporarily unavailable. Please try again
          shortly.
        </p>
      ) : data?.items.length ? (
        <div className="grid">
          {data.items.map((s) => (
            <article className="card scholarship-card" key={s.id}>
              {s.isSample && (
                <span className="badge sample">
                  FAKE SAMPLE · NOT AN OPPORTUNITY
                </span>
              )}
              <p className="eyebrow">
                <Link
                  prefetch={false}
                  href={'/scholarships/country/' + countrySlug(s.hostCountry)}
                >
                  {countryName(s.hostCountry)}
                </Link>{' '}
                · {fundingLabels[s.fundingType]}
              </p>
              <h2>
                <Link prefetch={false} href={'/scholarships/' + s.slug}>
                  {s.title}
                </Link>
              </h2>
              <p className="muted">{s.summary}</p>
              <div>
                {s.degreeLevels.map((d) => (
                  <Link
                    className="badge"
                    key={d}
                    href={
                      '/scholarships/degree/' +
                      degreeOptions.find((o) => o.value === d)?.slug
                    }
                  >
                    {degreeOptions.find((o) => o.value === d)?.label ?? d}
                  </Link>
                ))}
              </div>
              <span className="badge">
                {englishLabels[s.englishRequirement]}
              </span>
              <p className="muted">
                {s.isRolling
                  ? 'Rolling applications'
                  : s.deadline
                    ? 'Closes ' +
                      new Date(s.deadline).toLocaleDateString('en-GB', {
                        timeZone: 'UTC',
                      })
                    : 'Deadline not specified'}
              </p>
              <Link prefetch={false} href={'/scholarships/' + s.slug}>
                See eligibility & costs ↗
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="card">
          <h3>No matching scholarships</h3>
          <p>Try broadening your country, degree or funding preferences.</p>
          <Link href={base}>Reset filters</Link>
        </div>
      )}
      {data && (
        <nav aria-label="Results pages" className="row">
          {f.page > 1 && (
            <Link
              className="button secondary"
              href={
                base +
                '?' +
                searchQuery({ ...f, page: f.page - 1 }) +
                '#opportunities'
              }
            >
              ← Previous page
            </Link>
          )}
          {data.total > data.page * data.limit && (
            <Link
              className="button"
              href={
                base +
                '?' +
                searchQuery({ ...f, page: f.page + 1 }) +
                '#opportunities'
              }
            >
              Next page →
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
