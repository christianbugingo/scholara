import {
  z,
  degreeOptions,
  countryName,
  countrySlug,
  type Scholarship,
} from '@scholara/shared';
const absolute = z.string().url();
const programSchema = z.object({
  '@type': z.literal('EducationalOccupationalProgram'),
  '@id': absolute,
  name: z.string().min(1),
  description: z.string(),
  url: absolute,
  provider: z.object({
    '@type': z.literal('Organization'),
    name: z.string().min(1),
    url: absolute,
  }),
  programType: z.array(z.string()).min(1),
  applicationDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  image: absolute.optional(),
});
const breadcrumbsSchema = z.object({
  '@type': z.literal('BreadcrumbList'),
  itemListElement: z
    .array(
      z.object({
        '@type': z.literal('ListItem'),
        position: z.number().int().positive(),
        name: z.string().min(1),
        item: absolute,
      }),
    )
    .min(2),
});
export const structuredDataSchema = z.object({
  '@context': z.literal('https://schema.org'),
  '@graph': z.tuple([programSchema, breadcrumbsSchema]),
});
export function scholarshipStructuredData(s: Scholarship, origin: string) {
  const base = new URL(origin).origin;
  const url = base + '/scholarships/' + s.slug;
  return structuredDataSchema.parse({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'EducationalOccupationalProgram',
        '@id': url + '#program',
        name: s.title,
        description: s.summary,
        url,
        provider: {
          '@type': 'Organization',
          name: s.providerName,
          url: s.officialUrl,
        },
        programType: s.degreeLevels.map(
          (d) => degreeOptions.find((v) => v.value === d)?.label ?? d,
        ),
        ...(s.deadline ? { applicationDeadline: s.deadline.slice(0, 10) } : {}),
        ...(s.bannerImageUrl ? { image: s.bannerImageUrl } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Scholarships',
            item: base + '/scholarships',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: countryName(s.hostCountry),
            item: base + '/scholarships/country/' + countrySlug(s.hostCountry),
          },
          { '@type': 'ListItem', position: 3, name: s.title, item: url },
        ],
      },
    ],
  });
}
export function serializeStructuredData(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
