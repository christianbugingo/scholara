import { notFound, permanentRedirect } from 'next/navigation';
import { findCountry } from '@scholara/shared';
import { SearchResults } from '@/components/search-results';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import type { SearchParams } from '@/lib/search';
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ country: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const c = findCountry((await params).country);
  if (!c) return { title: 'Country not found', robots: { index: false } };
  const path = '/scholarships/country/' + c.slug;
  return {
    title: `Scholarships in ${c.name}`,
    description: `Explore scholarships in ${c.name}. Compare funding, eligibility, English requirements and out-of-pocket costs.`,
    alternates: { canonical: path },
    openGraph: { title: `Scholarships in ${c.name} | Scholara`, url: path },
    robots: Object.values(await searchParams).some(Boolean)
      ? { index: false, follow: true }
      : undefined,
  };
}
export default async function Country({
  params,
  searchParams,
}: {
  params: Promise<{ country: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { country } = await params;
  const c = findCountry(country);
  if (!c) notFound();
  if (country !== c.slug) {
    const p = await searchParams;
    const q = new URLSearchParams(
      Object.entries(p).filter(
        (v): v is [string, string] => typeof v[1] === 'string',
      ),
    );
    permanentRedirect(
      '/scholarships/country/' + c.slug + (q.size ? '?' + q : ''),
    );
  }
  return (
    <>
      <PublicHeader />
      <main className="container">
        <p className="eyebrow">Study destinations</p>
        <h1 className="page-title">Scholarships in {c.name}</h1>
        <p className="muted">
          Compare funding and application requirements for study in {c.name}.
          Nationality restrictions still apply—check each eligibility snapshot.
        </p>
        <SearchResults
          params={await searchParams}
          base={'/scholarships/country/' + c.slug}
          locked={{ hostCountry: c.code }}
        />
      </main>
      <PublicFooter />
    </>
  );
}
