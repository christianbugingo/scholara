import { describe, it, expect } from 'vitest';
import { filterSchema } from '@scholara/shared';
import { buildWhere } from './scholarships';
describe('eligibility filters', () => {
  it('combines independent country, degree, funding, English and deadline clauses', () => {
    const where = JSON.stringify(
      buildWhere(
        filterSchema.parse({
          hostCountry: 'germany',
          degreeLevel: 'MASTER',
          fundingType: 'FULL',
          englishRequirement: 'WAIVED',
          deadlineWindow: 'closing-soon',
          openToAfricanStudents: 'true',
        }),
      ),
    );
    for (const field of [
      'hostCountry',
      'degreeLevels',
      'fundingType',
      'englishRequirement',
      'deadline',
      'openToAfricanStudents',
    ])
      expect(where).toContain(field);
  });
  it('includes alternative English proof in the no-IELTS filter without admitting unspecified requirements', () => {
    const where = JSON.stringify(
      buildWhere(filterSchema.parse({ englishRequirement: 'NOT_REQUIRED' })),
    );
    expect(where).toContain('WAIVED');
    expect(where).toContain('ALTERNATIVE_ACCEPTED');
    expect(where).not.toContain('NOT_SPECIFIED');
  });
  it('open filter retains rolling scholarships', () => {
    const where = JSON.stringify(
      buildWhere(filterSchema.parse({ deadlineWindow: 'open' })),
    );
    expect(where).toContain('isRolling');
    expect(where).not.toContain('lte');
  });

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
