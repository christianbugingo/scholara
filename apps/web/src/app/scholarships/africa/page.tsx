import { notFound } from 'next/navigation';
import { SearchResults } from '@/components/search-results';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { getScholarships } from '@/lib/api';
import { apiQuery, type SearchParams } from '@/lib/search';
import { filterSchema } from '@scholara/shared';
export const metadata = {
  title: 'Scholarships for African students',
  description:
    'Find scholarships open to African students, with nationality exclusions, transparent costs and direct official portals.',
  alternates: { canonical: '/scholarships/africa' },
  openGraph: {
    title: 'Scholarships for African students | Scholara',
    description: 'Compare funding, eligibility and application costs.',
    url: '/scholarships/africa',
  },
  twitter: { card: 'summary', title: 'Scholarships for African students' },
};
export default async function Africa({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const locked = { eligibleRegion: 'AFRICA' as const };
  if (
    (await getScholarships('?' + apiQuery(filterSchema.parse(locked))))
      .total === 0
  )
    notFound();
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="container">
        <p className="eyebrow">Opportunities without borders</p>
        <h1 className="page-title">Scholarships for African students</h1>
        <p>
          Explore opportunities accepting African applicants. Check your
          nationality and any excluded countries in each listing; regional
          eligibility does not override an explicit exclusion.
        </p>
        <SearchResults
          params={await searchParams}
          base="/scholarships/africa"
          locked={locked}
        />
        <nav className="landing-links" aria-label="Related collections">
          <a href="/scholarships/degree/masters">Master’s scholarships</a>
          <a href="/scholarships">All opportunities</a>
          <a href="/about">How we verify</a>
        </nav>
      </main>
      <PublicFooter />
    </>
  );
}
