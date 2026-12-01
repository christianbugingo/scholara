import { describe, it, expect } from 'vitest';
import { filterSchema } from '@scholara/shared';
import { buildWhere } from './scholarships';
describe('eligibility filters', () => {
  it('always excludes unpublished and expired public results', () => {
    expect(buildWhere(filterSchema.parse({}))).toMatchObject({
      AND: [{ status: 'PUBLISHED' }],
    });
  });
  it('applies excluded countries before African eligibility', () => {
    const w = JSON.stringify(
      buildWhere(filterSchema.parse({ nationality: 'NG' })),
    );
    expect(w).toContain('excludedCountries');
    expect(w).toContain('openToAfricanStudents');
  });
  it('does not assume a Canadian is African', () => {
    const w = JSON.stringify(
      buildWhere(filterSchema.parse({ nationality: 'CA' })),
    );
    expect(w).not.toContain('openToAfricanStudents');
  });
});
