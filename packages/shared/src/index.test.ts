import { describe, it, expect } from 'vitest';
import { scholarshipInputSchema, loginSchema, filterSchema } from './index';
const valid = {
  title: 'Sample Test Scholarship',
  slug: 'sample-test-scholarship',
  providerName: 'Sample University',
  providerType: 'UNIVERSITY',
  hostCountry: 'DE',
  hostRegion: 'EUROPE',
  degreeLevels: ['MASTER'],
  fundingType: 'FULL',
  summary: 'This is a fictional sample scholarship.',
  description:
    'This is a fake scholarship used exclusively in validation tests.',
  englishRequirement: 'NOT_SPECIFIED',
  officialUrl: 'https://example.com/award',
};
describe('scholarship validation', () => {
  it('accepts complete manual draft and leaves unknown facts null', () => {
    const s = scholarshipInputSchema.parse(valid);
    expect(s.minGpa).toBeNull();
    expect(s.deadline).toBeNull();
    expect(s.status).toBe('DRAFT');
  });
  it.each([
    { officialUrl: 'javascript:alert(1)' },
    { hostCountry: 'Germany' },
    { fundingType: 'FREE' },
    { degreeLevels: [] },
    { aiConfidence: 1.2 },
    { minGpa: 5, gpaScale: 4 },
    { minGpa: 3 },
    { maxAge: 3.2 },
    { unexpected: 'value' },
    { deadline: 'tomorrow' },
    { isRolling: true, deadline: '2027-12-01T00:00:00.000Z' },
    { eligibleCountries: ['NG'], excludedCountries: ['NG'] },
    { coveredItems: [{ category: 'VISA', label: 'Visa', amount: -1 }] },
    {
      requiredDocuments: [
        { key: 'same', label: 'One', required: true },
        { key: 'same', label: 'Two', required: false },
      ],
    },
  ])('rejects invalid scholarship %j', (patch) => {
    expect(
      scholarshipInputSchema.safeParse({ ...valid, ...patch }).success,
    ).toBe(false);
  });
  it('accepts null unknown amounts and alternative English notes', () => {
    const parsed = scholarshipInputSchema.parse({
      ...valid,
      englishRequirement: 'ALTERNATIVE_ACCEPTED',
      englishNotes: 'English proficiency letter accepted',
      outOfPocketItems: [{ category: 'VISA', label: 'Visa', amount: null }],
    });
    expect(parsed.outOfPocketItems[0].amount).toBeNull();
  });
});
describe('request schemas', () => {
  it('bounds pagination', () => {
    expect(filterSchema.safeParse({ limit: 1000 }).success).toBe(false);
    expect(filterSchema.parse({ page: '2' }).page).toBe(2);
  });
  it('rejects malformed auth input', () => {
    expect(
      loginSchema.safeParse({ email: 'bad', password: 'pass' }).success,
    ).toBe(false);
  });
  it('normalizes email', () => {
    expect(
      loginSchema.parse({ email: 'ADMIN@example.com', password: 'pass' }).email,
    ).toBe('admin@example.com');
  });
});
