import { notFound, permanentRedirect } from 'next/navigation';
import { degreeOptions } from '@scholara/shared';
import { SearchResults } from '@/components/search-results';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import type { SearchParams } from '@/lib/search';
function findDegree(value: string) {
  return degreeOptions.find(
    (d) => d.slug === value || d.value.toLowerCase() === value.toLowerCase(),
  );
}
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ degree: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const d = findDegree((await params).degree);
  if (!d) return { title: 'Degree not found', robots: { index: false } };
  const path = '/scholarships/degree/' + d.slug;
  return {
    title: `${d.label} scholarships`,
    description: `Find ${d.label} funding with clear eligibility, application deadlines and transparent costs.`,
    alternates: { canonical: path },
    openGraph: { title: `${d.label} scholarships | Scholara`, url: path },
    robots: Object.values(await searchParams).some(Boolean)
      ? { index: false, follow: true }
      : undefined,
  };
}
export default async function Degree({
  params,
  searchParams,
}: {
  params: Promise<{ degree: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { degree } = await params;
  const d = findDegree(degree);
  if (!d) notFound();
  if (degree !== d.slug) permanentRedirect('/scholarships/degree/' + d.slug);
  return (
    <>
      <PublicHeader />
      <main className="container">
        <p className="eyebrow">Your academic path</p>
        <h1 className="page-title">{d.label} scholarships</h1>
        <p className="muted">
          Explore funding for your next stage of learning. Filter by
          destination, costs and requirements.
        </p>
        <SearchResults
          params={await searchParams}
          base={'/scholarships/degree/' + d.slug}
          locked={{ degreeLevel: d.value }}
        />
      </main>
      <PublicFooter />
    </>
  );
}
