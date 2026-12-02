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
    title: 'Find scholarships',
    description:
      'Filter scholarships by host country, degree, funding, English proof and deadline.',
    alternates: { canonical: '/scholarships' },
    twitter: {
      card: 'summary' as const,
      title: 'Find scholarships | Scholara',
      description:
        'Filter scholarships by eligibility, country, funding and deadlines.',
    },
    openGraph: { title: 'Find scholarships | Scholara', url: '/scholarships' },
    robots: Object.values(p).some(Boolean)
      ? { index: false, follow: true }
      : undefined,
  };
}
export default async function Scholarships({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="container">
        <p className="eyebrow">Your next chapter</p>
        <h1 className="page-title">Find the funding that fits.</h1>
        <p className="muted">
          Combine your preferences. Compare the real costs. Apply at the
          official source.
        </p>
        <SearchResults params={await searchParams} />
      </main>
      <PublicFooter />
    </>
  );
}
