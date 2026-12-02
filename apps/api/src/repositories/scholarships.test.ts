import { describe, it, expect } from 'vitest';
import { filterSchema } from '@scholara/shared';
import { buildSearchWhere, searchOrder } from './search';
describe('parameterized discovery filters', () => {
  it('requires published, non-expired results by default', () => {
    const query = buildSearchWhere(filterSchema.parse({}));
    expect(query.sql).toContain('PUBLISHED');
    expect(query.sql).toContain('deadline');
    expect(query.sql).toContain('IS NULL');
    expect(query.sql).toContain('isRolling');
  });
  it('combines multiple values with OR within a criterion and AND between criteria', () => {
    const f = filterSchema.parse({
      hostCountry: ['DE', 'GB'],
      degreeLevel: ['MASTER', 'PHD'],
      fundingType: ['FULL', 'PARTIAL'],
      englishRequirement: 'WAIVED',
      openToAfricanStudents: 'true',
      eligibleCountry: 'NG',
    });
    const query = buildSearchWhere(f);
    for (const value of ['DE', 'GB', 'MASTER', 'PHD', 'FULL', 'PARTIAL', 'NG'])
      expect(query.values).toContain(value);
    expect(query.sql).toContain(' AND ');
    expect(query.sql).toContain(' && ARRAY');
    expect(query.sql).toContain('NOT (s."excludedCountries"');
    expect(query.values).toContain('ALTERNATIVE_ACCEPTED');
  });
  it('keeps query text bound as a parameter, including malicious punctuation', () => {
    const q = "robotics'; DROP TABLE scholarship; --";
    const query = buildSearchWhere(filterSchema.parse({ q }));
    expect(query.sql).not.toContain(q);
    expect(query.values).toContain(q);
    expect(query.sql).toContain('websearch_to_tsquery');
  });
  it('never assumes a non-African nationality is African', () => {
    const query = buildSearchWhere(
      filterSchema.parse({ eligibleCountry: 'CA' }),
    );
    expect(query.sql).not.toContain('OR s."openToAfricanStudents"');
  });
  it('handles explicit false booleans without truthy coercion', () => {
    const query = buildSearchWhere(
      filterSchema.parse({ openToAfricanStudents: false }),
    );
    expect(query.values).toContain(false);
    expect(
      filterSchema.safeParse({ openToAfricanStudents: 'anything' }).success,
    ).toBe(false);
  });
  it('validates repeated and comma-separated values and rejects unknown enums', () => {
    expect(
      filterSchema.parse({ degreeLevel: 'MASTER,PHD' }).degreeLevel,
    ).toEqual(['MASTER', 'PHD']);
    expect(
      filterSchema.safeParse({ degreeLevel: ['MASTER', 'fake'] }).success,
    ).toBe(false);
  });
  it('selects relevance for a search and stable date ordering otherwise', () => {
    const f = filterSchema.parse({ q: 'engineering' });
    expect(f.sort).toBe('relevance');
    expect(searchOrder(f).sql).toContain('ts_rank_cd');
    expect(searchOrder(filterSchema.parse({ sort: 'deadline' })).sql).toContain(
      'NULLS LAST',
    );
  });
});
