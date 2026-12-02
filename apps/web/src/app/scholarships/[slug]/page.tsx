import Image from 'next/image';
import Link from 'next/link';
import Markdown from 'react-markdown';
import { notFound } from 'next/navigation';
import { getScholarship, ApiError } from '@/lib/api';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { Checklist } from '@/components/checklist';
import {
  ScholarshipEngagement,
  OfficialLink,
} from '@/components/scholarship-engagement';
import {
  isOfficialLinkVerified,
  countryName,
  countrySlug,
  degreeOptions,
  fundingLabels,
  englishLabels,
  type ScholarshipInput,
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
              ? `${v.currency ?? 'Currency not specified'} ${v.amount.toLocaleString('en-GB')}`
              : 'Amount not specified — confirm with provider'}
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
  const canonical =
    (process.env.WEB_URL ?? 'http://localhost:3000') + '/scholarships/' + slug;
  const standardDocuments = [
    {
      key: 'preparation-sop',
      label: 'Statement of purpose (SOP)',
      required: false,
    },
    { key: 'preparation-cv', label: 'CV / résumé', required: false },
    {
      key: 'preparation-transcripts',
      label: 'Academic transcripts',
      required: false,
    },
    {
      key: 'preparation-references',
      label: 'Reference letters',
      required: false,
    },
  ];
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOccupationalProgram',
    '@id': canonical + '#program',
    name: s.title,
    description: s.summary,
    url: canonical,
    provider: {
      '@type': 'Organization',
      name: s.providerName,
      url: s.officialUrl,
    },
    educationalLevel: s.degreeLevels.map(
      (d) => degreeOptions.find((v) => v.value === d)?.label ?? d,
    ),
    ...(s.deadline ? { applicationDeadline: s.deadline.slice(0, 10) } : {}),
    ...(s.bannerImageUrl ? { image: s.bannerImageUrl } : {}),
  };
  return (
    <>
      <PublicHeader />
      <main className="container detail">
        <nav aria-label="Breadcrumb">
          <Link href="/scholarships">Scholarships</Link> /{' '}
          <Link href={'/scholarships/country/' + countrySlug(s.hostCountry)}>
            {countryName(s.hostCountry)}
          </Link>
        </nav>
        {s.isSample && (
          <p className="notice">
            FAKE SAMPLE — This fictional scholarship is for demonstration only.
            Do not apply or make payments.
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
                    : 'Official link not yet verified'}
                </p>
              )}
            </div>
            {!s.isSample && <OfficialLink url={s.officialUrl} slug={s.slug} />}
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
              <h3>What is Covered</h3>
              <Costs items={s.coveredItems} />
            </div>
            <div className="cost-column out-of-pocket">
              <h3>Hidden / Out-of-Pocket Costs</h3>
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
                  : 'Not specified — confirm with provider'}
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
              : 'See regional eligibility and official requirements'}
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
              The provider has not specified documents. These are common
              preparation suggestions, not verified requirements.
            </p>
          )}
          <Checklist
            key={s.id}
            id={s.id}
            documents={
              s.requiredDocuments.length
                ? s.requiredDocuments
                : standardDocuments
            }
          />
        </section>
        {!s.isSample && <ScholarshipEngagement slug={s.slug} />}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structured).replace(/</g, '\u003c'),
          }}
        />
      </main>
      <PublicFooter />
    </>
  );
}
