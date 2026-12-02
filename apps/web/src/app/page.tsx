import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { SearchResults } from '@/components/search-results';
import type { SearchParams } from '@/lib/search';
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const p = await searchParams;
  return {
    alternates: { canonical: '/' },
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
            <Link href="/scholarships">Explore all scholarships →</Link>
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
        <SearchResults params={await searchParams} base="/" />
      </main>
      <PublicFooter />
    </>
  );
}
