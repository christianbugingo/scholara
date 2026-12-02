import { describe, it, expect } from 'vitest';
import {
  countries,
  isOfficialLinkVerified,
  countryName,
  countrySlug,
  findCountry,
  filterSchema,
  scholarshipInputSchema,
  degreeLevels,
} from './index';
describe('country catalog', () => {
  it.each([
    ['GB', 'United Kingdom', 'united-kingdom'],
    ['DE', 'Germany', 'germany'],
    ['US', 'United States', 'united-states'],
    ['CA', 'Canada', 'canada'],
    ['TR', 'Türkiye', 'turkiye'],
    ['NG', 'Nigeria', 'nigeria'],
  ])('maps %s to its display name and URL', (code, name, slug) => {
    expect(countryName(code)).toBe(name);
    expect(countrySlug(code)).toBe(slug);
    expect(findCountry(name)?.code).toBe(code);
    expect(findCountry(slug)?.code).toBe(code);
  });
  it('round trips every catalog country and keeps slugs unique', () => {
    expect(new Set(countries.map((c) => c.slug)).size).toBe(countries.length);
    for (const c of countries) expect(findCountry(c.slug)?.code).toBe(c.code);
  });
  it('supports common aliases and rejects unknown names', () => {
    expect(findCountry('Turkey')?.code).toBe('TR');
    expect(findCountry('UK')?.code).toBe('GB');
    expect(findCountry('Not a country')).toBeUndefined();
  });
  it('accepts readable API filter names but keeps storage codes', () => {
    expect(
      filterSchema.parse({
        hostCountry: 'united-kingdom',
        nationality: 'Nigeria',
      }),
    ).toMatchObject({ hostCountry: ['GB'], nationality: 'NG' });
    expect(
      filterSchema.safeParse({ hostCountry: 'unknown-country' }).success,
    ).toBe(false);
  });
  it('adds Fellowship without removing Postdoc', () => {
    expect(degreeLevels).toContain('FELLOWSHIP');
    expect(degreeLevels).toContain('POSTDOC');
    expect(scholarshipInputSchema).toBeDefined();
  });
});

describe('official-link trust labels', () => {
  it('requires a successful recorded check and never verifies sample data', () => {
    expect(
      isOfficialLinkVerified({ isSample: false, linkVerifiedAt: null }),
    ).toBe(false);
    expect(
      isOfficialLinkVerified({
        isSample: true,
        linkVerifiedAt: '2026-12-01T00:00:00.000Z',
      }),
    ).toBe(false);
    expect(
      isOfficialLinkVerified({ isSample: false, linkVerifiedAt: 'invalid' }),
    ).toBe(false);
    expect(
      isOfficialLinkVerified({
        isSample: false,
        linkVerifiedAt: '2026-12-01T00:00:00.000Z',
      }),
    ).toBe(true);
  });
  it('does not show an old verification after a newer failed check', () => {
    expect(
      isOfficialLinkVerified({
        isSample: false,
        linkVerifiedAt: '2026-12-01T00:00:00.000Z',
        linkCheckFailedAt: '2026-12-02T00:00:00.000Z',
      }),
    ).toBe(false);
  });
});
