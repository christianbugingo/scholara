import Link from 'next/link';
import { getScholarships } from '@/lib/api';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
export const metadata = { alternates: { canonical: '/' } };
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (typeof v === 'string' && v) query.set(k, v);
  let data;
  try {
    data = await getScholarships('?' + query);
  } catch {
    return (
      <>
        <PublicHeader />
        <main className="container">
          <h1>Your next chapter starts here.</h1>
          <p role="status" className="notice">
            Scholarship listings are temporarily unavailable. Please try again
            shortly.
          </p>
        </main>
        <PublicFooter />
      </>
    );
  }
  return (
    <>
      <PublicHeader />
      <main className="container">
        <section className="hero">
          <div>
            <p className="eyebrow">Opportunity, without the guesswork</p>
            <h1>
              Big ambitions.
              <br />
              Clear opportunities.
            </h1>
            <p className="muted">
              Find funding for your next chapter. Understand the requirements,
              see the real costs, and go straight to the source.
            </p>
          </div>
          <aside className="hero-card">
            <p>YOUR FUTURE, IN FOCUS</p>
            <strong>
              Less searching.
              <br />
              More possibility.
            </strong>
            <p>Direct portals · Transparent costs · Clear eligibility</p>
          </aside>
        </section>
        <form className="search" action="/">
          <label>
            Search scholarships
            <input
              name="q"
              placeholder="Subject, university or award"
              defaultValue={typeof params.q === 'string' ? params.q : ''}
            />
          </label>
          <label>
            Degree
            <select
              name="degreeLevel"
              defaultValue={
                typeof params.degreeLevel === 'string' ? params.degreeLevel : ''
              }
            >
              <option value="">All degrees</option>
              {['BACHELOR', 'MASTER', 'PHD', 'POSTDOC', 'INTERNSHIP'].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
          <button type="submit">Find opportunities ↗</button>
        </form>
        <div className="row">
          <h2>
            Explore scholarships <span className="muted">({data.total})</span>
          </h2>
          <Link
            className="button secondary"
            href={
              params.openToAfricanStudents === 'true'
                ? '/'
                : '/?openToAfricanStudents=true'
            }
          >
            Open to African students{' '}
            {params.openToAfricanStudents === 'true' ? '✓' : '→'}
          </Link>
        </div>
        {data.items.length === 0 ? (
          <p className="card">No scholarships match your search.</p>
        ) : (
          <div className="grid">
            {data.items.map((s) => (
              <article className="card" key={s.id}>
                {s.isSample && (
                  <span className="badge sample">
                    FAKE SAMPLE · NOT AN OPPORTUNITY
                  </span>
                )}
                <p className="eyebrow">
                  {s.hostCountry} · {s.fundingType.replaceAll('_', ' ')}
                </p>
                <h2>
                  <Link href={'/scholarships/' + s.slug}>{s.title}</Link>
                </h2>
                <p className="muted">{s.summary}</p>
                <span className="badge">{s.degreeLevels.join(' / ')}</span>
                <span className="badge">
                  {s.englishRequirement.replaceAll('_', ' ')}
                </span>
                <p>
                  <Link href={'/scholarships/' + s.slug}>See details ↗</Link>
                </p>
              </article>
            ))}
          </div>
        )}
        {data.total > data.page * data.limit && (
          <Link
            className="button"
            href={
              '/?' +
              new URLSearchParams({
                ...Object.fromEntries(query),
                page: String(data.page + 1),
              })
            }
          >
            Next page →
          </Link>
        )}
      </main>
      <PublicFooter />
    </>
  );
}
