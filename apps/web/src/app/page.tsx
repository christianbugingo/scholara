import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { SearchResults } from '@/components/search-results';
import { parseSearch, removeFilter, type SearchParams } from '@/lib/search';
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const p = await searchParams;
  return {
    alternates: { canonical: '/' },
    twitter: {
      card: 'summary' as const,
      title: 'Scholara — Funding your next chapter',
      description:
        'Scholarships with clear eligibility, official links and honest costs.',
    },
    openGraph: {
      title: 'Scholara — Funding your next chapter',
      description:
        'Find scholarships with clear eligibility, real costs and direct official links.',
      url: '/',
    },
    robots: Object.values(p).some(Boolean)
      ? { index: false, follow: true }
      : undefined,
  };
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const { filters, query } = parseSearch(params);
  const african = removeFilter(query, 'openToAfricanStudents');
  if (!filters.openToAfricanStudents)
    african.set('openToAfricanStudents', 'true');
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="container">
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
            <form action="/" className="hero-search">
              <label htmlFor="hero-search">Find a scholarship</label>
              <div>
                <input
                  id="hero-search"
                  type="search"
                  name="q"
                  defaultValue={filters.q ?? ''}
                  placeholder="University, subject or scholarship"
                  maxLength={200}
                />
                <button>Search</button>
              </div>
              {[...query]
                .filter(([key]) => !['q', 'page'].includes(key))
                .map(([key, value], index) => (
                  <input
                    key={key + index}
                    type="hidden"
                    name={key}
                    value={value}
                  />
                ))}
            </form>
            <Link
              prefetch={false}
              className="button secondary"
              href={'/?' + african + '#opportunities'}
            >
              Open to African students{' '}
              {filters.openToAfricanStudents ? '✓' : '→'}
            </Link>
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
        <SearchResults params={params} base="/" />
      </main>
      <PublicFooter />
    </>
  );
}
