import Image from 'next/image';
import Link from 'next/link';
import Markdown from 'react-markdown';
import { notFound } from 'next/navigation';
import { getScholarship, publicApi, ApiError } from '@/lib/api';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import {
  scholarshipStructuredData,
  serializeStructuredData,
} from '@/lib/structured-data';
import { Checklist } from '@/components/checklist';

import {
  isOfficialLinkVerified,
  deadlineState,
  daysUntil,
  countryName,
  countrySlug,
  degreeOptions,
  fundingLabels,
  englishLabels,
  type ScholarshipInput,
  type Scholarship,
} from '@scholara/shared';
function date(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  try {
    const s = await getScholarship(slug);
    const path = '/scholarships/' + slug;
    return {
      title: s.title,
      description: s.summary,
      alternates: { canonical: path },
      openGraph: {
        type: 'article',
        title: s.title,
        description: s.summary,
        url: path,
        ...(s.bannerImageUrl
          ? { images: [{ url: s.bannerImageUrl, alt: s.title }] }
          : {}),
      },
      twitter: {
        card: s.bannerImageUrl
          ? ('summary_large_image' as const)
          : ('summary' as const),
        title: s.title,
        description: s.summary,
      },
      robots: s.isSample ? { index: false, follow: false } : undefined,
    };
  } catch {
    return {
      title: 'Scholarship unavailable',
      robots: { index: false, follow: false },
    };
  }
}
function Costs({ items }: { items: ScholarshipInput['coveredItems'] }) {
  return items.length ? (
    <ul>
      {items.map((v, i) => (
        <li key={i}>
          <strong>{v.label}</strong>
          <div>
            {v.amount != null
              ? v.currency
                ? new Intl.NumberFormat('en-GB', {
                    style: 'currency',
                    currency: v.currency,
                  }).format(v.amount)
                : `${v.amount.toLocaleString('en-GB')} — currency: Not specified`
              : 'Not specified — check the official site'}
          </div>
          {v.notes && <p className="muted">{v.notes}</p>}
        </li>
      ))}
    </ul>
  ) : (
    <p className="muted">
      Not specified by the provider. Confirm directly; do not assume these costs
      are zero.
    </p>
  );
}
export default async function Detail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let s;
  try {
    s = await getScholarship(slug);
  } catch (e) {
    if (e instanceof ApiError && [404, 410].includes(e.status)) notFound();
    throw e;
  }
  const state = deadlineState(s);
  const remaining = s.deadline && !s.isRolling ? daysUntil(s.deadline) : null;
  const also = await publicApi<Scholarship[]>(
    '/scholarships/' + s.slug + '/related',
  ).catch(() => []);
  const structured = scholarshipStructuredData(
    s,
    process.env.WEB_URL ?? 'http://localhost:3000',
  );
  return (
    <>
      <PublicHeader />
      <main id="main-content" className="container detail">
        <nav aria-label="Breadcrumb">
          <Link prefetch={false} href="/scholarships">
            Scholarships
          </Link>{' '}
          /{' '}
          <Link
            prefetch={false}
            href={'/scholarships/country/' + countrySlug(s.hostCountry)}
          >
            {countryName(s.hostCountry)}
          </Link>
        </nav>
        {s.isSample && (
          <p className="notice">
            Sample listing — This fictional scholarship is for demonstration
            only. Do not apply or make payments.
          </p>
        )}
        {state === 'closed' && (
          <p className="notice closed-banner" role="status">
            Applications closed. This listing is available for reference for 30
            days after its deadline. Check the official site for future intakes.
          </p>
        )}
        {remaining !== null && remaining >= 0 && (
          <p className={remaining <= 30 ? 'deadline-highlight' : 'muted'}>
            {remaining === 0
              ? 'Applications close today'
              : `${remaining} days until the deadline`}
          </p>
        )}
        {s.bannerImageUrl && (
          <Image
            className="detail-banner"
            src={s.bannerImageUrl}
            alt={s.providerName + ' scholarship banner'}
            width={1200}
            height={400}
            sizes="(max-width: 900px) 100vw, 852px"
          />
        )}
        <div className="detail-header">
          <p className="eyebrow">
            {s.providerName} · {countryName(s.hostCountry)}
          </p>
          <h1>{s.title}</h1>
          <p>{s.summary}</p>
          <span className="badge">{fundingLabels[s.fundingType]}</span>
          {s.degreeLevels.map((d) => (
            <Link
              key={d}
              prefetch={false}
              className="badge"
              href={
                '/scholarships/degree/' +
                degreeOptions.find((v) => v.value === d)?.slug
              }
            >
              {degreeOptions.find((v) => v.value === d)?.label ?? d}
            </Link>
          ))}
          <div className="row">
            <div>
              {isOfficialLinkVerified(s) && s.linkVerifiedAt ? (
                <>
                  <span className="badge verified">
                    ✓ Verified Official Link
                  </span>
                  <p className="muted">
                    Last checked{' '}
                    <time dateTime={s.linkVerifiedAt}>
                      {date(s.linkVerifiedAt)}
                    </time>
                    . This confirms link availability, not endorsement.
                  </p>
                </>
              ) : (
                <p className="badge">
                  {s.linkCheckFailedAt
                    ? 'Latest official link check failed'
                    : 'Link not yet verified'}
                </p>
              )}
            </div>
            {!s.isSample && (
              <a
                className="button"
                href={s.officialUrl}
                data-official-link
                data-scholarship-slug={s.slug}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                Visit the official site ↗
              </a>
            )}
          </div>
        </div>
        <section className="card">
          <h2>Financial Transparency Breakdown</h2>
          <p className="muted">
            Funding should never mean surprises. Unknown costs are not free
            costs.
          </p>
          <div className="two">
            <div className="cost-column">
              <h3>What is covered</h3>
              <Costs items={s.coveredItems} />
            </div>
            <div className="cost-column out-of-pocket">
              <h3>What you pay out-of-pocket</h3>
              <Costs items={s.outOfPocketItems} />
              <p className="muted">
                Check application fees, visa fees, flights and health insurance
                with the official provider, even if they are not listed.
              </p>
            </div>
          </div>
        </section>
        <section className="card">
          <h2>Eligibility snapshot</h2>
          <span className="badge">{englishLabels[s.englishRequirement]}</span>
          {s.openToAfricanStudents && (
            <span className="badge verified">Open to African Students</span>
          )}
          <div className="detail-facts">
            <p>
              <strong>GPA</strong>
              <br />
              {s.minGpa !== null
                ? `${s.minGpa} / ${s.gpaScale}`
                : 'Not specified'}
            </p>
            <p>
              <strong>Maximum age</strong>
              <br />
              {s.maxAge ?? 'Not specified'}
            </p>
            <p>
              <strong>Work experience</strong>
              <br />
              {s.minWorkExperienceYears !== null
                ? `${s.minWorkExperienceYears} years`
                : 'Not specified'}
            </p>
            <p>
              <strong>Application deadline</strong>
              <br />
              {s.isRolling
                ? 'Rolling applications'
                : s.deadline
                  ? date(s.deadline)
                  : 'Not specified — check the official site'}
            </p>
          </div>
          {s.englishNotes && (
            <p>
              <strong>English alternatives: </strong>
              {s.englishNotes}
            </p>
          )}
          <p>
            <strong>Eligible countries: </strong>
            {s.eligibleCountries.length
              ? s.eligibleCountries.map(countryName).join(', ')
              : 'Not specified — check the official site'}
          </p>
          {s.eligibleRegions.length > 0 && (
            <p>
              <strong>Eligible regions: </strong>
              {s.eligibleRegions
                .map((r) =>
                  r === 'GLOBAL'
                    ? 'Worldwide'
                    : r.replaceAll('_', ' ').toLowerCase(),
                )
                .join(', ')}
            </p>
          )}
          {s.excludedCountries.length > 0 && (
            <p>
              <strong>Excluded countries: </strong>
              {s.excludedCountries.map(countryName).join(', ')}
            </p>
          )}
          <p className="muted">
            Country exclusions take priority. Confirm all requirements at the
            official portal.
          </p>
        </section>
        <section className="card">
          <h2>About this scholarship</h2>
          <div className="prose">
            <Markdown
              skipHtml
              disallowedElements={['img']}
              components={{
                h1: ({ children }) => <h3>{children}</h3>,
                h2: ({ children }) => <h3>{children}</h3>,
                a: ({ children, href }) => (
                  <a href={href} rel="noopener noreferrer" target="_blank">
                    {children}
                  </a>
                ),
              }}
            >
              {s.description}
            </Markdown>
          </div>
        </section>
        <section className="card">
          <h2>Your document checklist</h2>
          {!s.requiredDocuments.length && (
            <p className="notice">
              Document requirements: Not specified. Check the official site.
            </p>
          )}
          <Checklist
            key={s.id}
            id={s.id}
            slug={s.slug}
            track={!s.isSample}
            documents={s.requiredDocuments}
          />
        </section>
        {also.length > 0 && (
          <section aria-label="Related scholarships">
            <h2>Related scholarships</h2>
            <div className="grid">
              {also.map((item) => (
                <article key={item.id} className="card">
                  <a href={'/scholarships/' + item.slug}>{item.title}</a>
                  <p>{countryName(item.hostCountry)}</p>
                  {item.isSample && (
                    <span className="badge sample">Sample listing</span>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredData(structured),
          }}
        />
      </main>
      <PublicFooter />
    </>
  );
}
