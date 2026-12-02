import { describe, it, expect } from 'vitest';
import { parseSearch, searchQuery, apiQuery } from './search';
describe('shareable discovery filters', () => {
  it('combines readable filters into the API contract', () => {
    const { filters, error } = parseSearch({
      hostCountry: 'united-kingdom',
      degreeLevel: 'masters',
      fundingType: 'fully-funded',
      englishRequirement: 'waived',
      deadlineWindow: 'open',
      openToAfricanStudents: 'true',
      nationality: 'Nigeria',
    });
    expect(error).toBeNull();
    expect(filters).toMatchObject({
      hostCountry: ['GB'],
      degreeLevel: ['MASTER'],
      fundingType: ['FULL'],
      englishRequirement: 'WAIVED',
      deadlineWindow: 'open',
      openToAfricanStudents: true,
      nationality: 'NG',
    });
    expect(searchQuery(filters).get('hostCountry')).toBe('united-kingdom');
    expect(apiQuery(filters).get('hostCountry')).toBe('GB');
  });
  it('keeps all filters during pagination and toggle changes', () => {
    const f = parseSearch({
      hostCountry: 'germany',
      degreeLevel: 'fellowship',
      q: 'science',
      fundingType: 'partial',
    }).filters;
    const q = searchQuery({
      ...f,
      page: 2,
      limit: 1,
      openToAfricanStudents: true,
    });
    expect(q.get('degreeLevel')).toBe('fellowship');
    expect(q.get('hostCountry')).toBe('germany');
    expect(q.get('q')).toBe('science');
    expect(q.get('page')).toBe('2');
    expect(q.get('limit')).toBe('1');
  });
  it('locks country and degree landing-page constraints', () => {
    const { filters } = parseSearch(
      { hostCountry: 'canada', degreeLevel: 'phd' },
      { hostCountry: ['DE'], degreeLevel: ['MASTER'] },
    );
    expect(filters.hostCountry).toEqual(['DE']);
    expect(filters.degreeLevel).toEqual(['MASTER']);
  });
  it('fails gracefully for invalid queries and ignores tracking parameters', () => {
    expect(parseSearch({ hostCountry: 'fake' }).error).toBeTruthy();
    expect(parseSearch({ utm_source: 'test', q: 'biology' }).filters.q).toBe(
      'biology',
    );
  });
});
