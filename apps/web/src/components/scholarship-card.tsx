import Image from 'next/image';
import Link from 'next/link';
import {
  countryName,
  countrySlug,
  degreeOptions,
  fundingLabels,
  englishLabels,
  daysUntil,
  type Scholarship,
} from '@scholara/shared';
export function countryFlag(code: string) {
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)),
  );
}
export function ScholarshipCard({ item: s }: { item: Scholarship }) {
  const days = s.deadline && !s.isRolling ? daysUntil(s.deadline) : null;
  return (
    <article className="card scholarship-card">
      {s.bannerImageUrl && (
        <Image
          className="card-thumbnail"
          src={s.bannerImageUrl}
          alt=""
          width={400}
          height={160}
          sizes="(max-width: 700px) 100vw, 350px"
          loading="lazy"
        />
      )}
      {s.isSample && (
        <p className="badge sample">
          Sample listing — fictional, not an opportunity
        </p>
      )}
      <p className="eyebrow">
        <span aria-hidden="true">{countryFlag(s.hostCountry)} </span>
        <Link
          prefetch={false}
          href={'/scholarships/country/' + countrySlug(s.hostCountry)}
        >
          {countryName(s.hostCountry)}
        </Link>
      </p>
      <h2>
        <Link prefetch={false} href={'/scholarships/' + s.slug}>
          {s.title}
        </Link>
      </h2>
      <p className="provider">{s.providerName}</p>
      <p className="muted">{s.summary}</p>
      <div>
        {s.degreeLevels.map((d) => (
          <span className="badge" key={d}>
            {degreeOptions.find((v) => v.value === d)?.label ?? d}
          </span>
        ))}
        <span className="badge funding">{fundingLabels[s.fundingType]}</span>
        <span className="badge">{englishLabels[s.englishRequirement]}</span>
      </div>
      <p
        className={
          days !== null && days >= 0 && days <= 30
            ? 'deadline-highlight'
            : 'muted'
        }
      >
        {s.isRolling
          ? 'Rolling applications'
          : s.deadline
            ? days !== null && days < 0
              ? 'Applications closed'
              : 'Closes ' +
                new Date(s.deadline).toLocaleDateString('en-GB', {
                  timeZone: 'UTC',
                })
            : 'Deadline: Not specified — check the official site'}
        {days !== null &&
          days >= 0 &&
          days <= 30 &&
          ` · ${days === 0 ? 'Closing today' : days + ' days left'}`}
      </p>
      <Link prefetch={false} href={'/scholarships/' + s.slug}>
        See eligibility & costs ↗
      </Link>
    </article>
  );
}
