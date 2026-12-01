import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getScholarship, ApiError } from '@/lib/api';
import { PublicHeader, PublicFooter } from '@/components/public-shell';
import { Checklist } from '@/components/checklist';
import type { ScholarshipInput } from '@scholara/shared';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  try {
    const s = await getScholarship(slug);
    return {
      title: s.title,
      description: s.summary,
      alternates: { canonical: '/scholarships/' + slug },
      ...(s.isSample ? { robots: { index: false, follow: false } } : {}),
    };
  } catch {
    return { title: 'Scholarship unavailable', robots: { index: false } };
  }
}
function Costs({ items }: { items: ScholarshipInput['coveredItems'] }) {
  return items.length ? (
    <ul>
      {items.map((v, i) => (
        <li key={i}>
          <strong>{v.label}</strong>
          {v.amount != null
            ? ` — ${v.currency ?? ''} ${v.amount}`
            : ' — amount not specified'}
          {v.notes && <p className="muted">{v.notes}</p>}
        </li>
      ))}
    </ul>
  ) : (
    <p className="muted">Not specified by the provider. Confirm directly.</p>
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
  return (
    <>
      <PublicHeader />
      <main className="container detail">
        {s.isSample && (
          <p className="notice">
            FAKE SAMPLE — This fictional scholarship is for demonstration only.
            Do not apply or make payments.
          </p>
        )}
        {s.bannerImageUrl && (
          <Image
            src={s.bannerImageUrl}
            alt=""
            width={1200}
            height={400}
            style={{ width: '100%', height: 'auto' }}
          />
        )}
        <p className="eyebrow">
          {s.providerName} · {s.hostCountry}
        </p>
        <h1>{s.title}</h1>
        <p>{s.summary}</p>
        <div className="row">
          <span className="badge">
            {s.linkVerifiedAt
              ? 'Link checked ' +
                new Date(s.linkVerifiedAt).toLocaleDateString('en-GB')
              : 'Official link not yet verified'}
          </span>
          {!s.isSample && (
            <a
              className="button"
              href={s.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Go to official portal ↗
            </a>
          )}
        </div>
        <section className="card" style={{ marginTop: '2rem' }}>
          <h2>Financial transparency</h2>
          <div className="two">
            <div>
              <h3>What is covered</h3>
              <Costs items={s.coveredItems} />
            </div>
            <div>
              <h3>What you pay out-of-pocket</h3>
              <Costs items={s.outOfPocketItems} />
            </div>
          </div>
        </section>
        <section className="card" style={{ marginTop: '1rem' }}>
          <h2>Eligibility snapshot</h2>
          <span className="badge">{s.degreeLevels.join(' / ')}</span>
          <span className="badge">
            English: {s.englishRequirement.replaceAll('_', ' ')}
          </span>
          <p>
            GPA:{' '}
            {s.minGpa !== null ? `${s.minGpa}/${s.gpaScale}` : 'Not specified'}{' '}
            · Maximum age: {s.maxAge ?? 'Not specified'} · Work experience:{' '}
            {s.minWorkExperienceYears ?? 'Not specified'}
          </p>
          <p>{s.englishNotes}</p>
          <p>
            Deadline:{' '}
            {s.isRolling
              ? 'Rolling applications'
              : s.deadline
                ? new Date(s.deadline).toLocaleDateString('en-GB')
                : 'Not specified'}
          </p>
        </section>
        <section className="card" style={{ marginTop: '1rem' }}>
          <h2>About this scholarship</h2>
          <div className="prose">{s.description}</div>
        </section>
        <section className="card" style={{ marginTop: '1rem' }}>
          <h2>Your document checklist</h2>
          <Checklist id={s.id} documents={s.requiredDocuments} />
        </section>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'EducationalOccupationalProgram',
              name: s.title,
              description: s.summary,
              provider: { '@type': 'Organization', name: s.providerName },
              url: s.officialUrl,
            }).replace(/</g, '\u003c'),
          }}
        />
      </main>
      <PublicFooter />
    </>
  );
}
