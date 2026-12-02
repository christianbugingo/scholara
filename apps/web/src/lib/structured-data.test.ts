import { describe, it, expect } from 'vitest';
import { scholarshipInputSchema, type Scholarship } from '@scholara/shared';
import {
  scholarshipStructuredData,
  serializeStructuredData,
  structuredDataSchema,
} from './structured-data';
const fixture: Scholarship = {
  ...scholarshipInputSchema.parse({
    title: 'Sample </script><script>alert(1)</script> award',
    slug: 'sample-structured-award',
    providerName: 'Sample university',
    providerType: 'UNIVERSITY',
    hostCountry: 'DE',
    hostRegion: 'EUROPE',
    degreeLevels: ['MASTER'],
    fundingType: 'FULL',
    summary: 'A fictional sample used for metadata checks.',
    description: 'A fictional sample used only for metadata verification.',
    englishRequirement: 'NOT_SPECIFIED',
    officialUrl: 'https://example.com/sample',
    isSample: true,
  }),
  id: 'fixture',
  dedupeKey: 'fixture',
  publishedAt: null,
  linkVerifiedAt: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};
describe('scholarship JSON-LD', () => {
  it('validates Program and BreadcrumbList with absolute canonical URLs', () => {
    const document = scholarshipStructuredData(
      fixture,
      'https://scholara.example',
    );
    expect(structuredDataSchema.safeParse(document).success).toBe(true);
    expect(document['@graph'][0].url).toBe(
      'https://scholara.example/scholarships/sample-structured-award',
    );
    expect(
      document['@graph'][1].itemListElement.map((v) => v.position),
    ).toEqual([1, 2, 3]);
    expect(document['@graph'][0]).not.toHaveProperty('applicationDeadline');
  });
  it('prevents scholarship text from closing a script element', () => {
    const text = serializeStructuredData(
      scholarshipStructuredData(fixture, 'https://scholara.example'),
    );
    expect(text).not.toContain('</script>');
    expect(JSON.parse(text)['@graph'][0].name).toBe(fixture.title);
  });
});
