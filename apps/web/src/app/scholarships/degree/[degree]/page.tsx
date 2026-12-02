import { notFound, permanentRedirect } from 'next/navigation';
import { degreeOptions } from '@scholara/shared';
import { getScholarships } from '@/lib/api';
import { apiQuery, rawSearchQuery } from '@/lib/search';
import { filterSchema } from '@scholara/shared';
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
    twitter: {
      card: 'summary' as const,
      title: `${d.label} scholarships`,
      description: `Compare ${d.label} funding, requirements and costs.`,
    },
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
  if (degree !== d.slug) {
    const q = rawSearchQuery(await searchParams);
    permanentRedirect(
      '/scholarships/degree/' + d.slug + (q.size ? '?' + q : ''),
    );
  }
  if (
    (
      await getScholarships(
        '?' + apiQuery(filterSchema.parse({ degreeLevel: [d.value] })),
      )
    ).total === 0
  )
    notFound();
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="container">
        <p className="eyebrow">Your academic path</p>
        <h1 className="page-title">{d.label} scholarships</h1>
        <p className="muted">
          Explore funding for your next stage of learning. Filter by
          destination, costs and requirements.
        </p>
        <SearchResults
          params={await searchParams}
          base={'/scholarships/degree/' + d.slug}
          locked={{ degreeLevel: [d.value] }}
        />
        <nav
          className="landing-links"
          aria-label="Related scholarship collections"
        >
          <a href="/scholarships/africa">
            Scholarships open to African students
          </a>
          <a href="/scholarships">All scholarships</a>
          <a href="/about">How we verify scholarships</a>
        </nav>
      </main>
      <PublicFooter />
    </>
  );
}
