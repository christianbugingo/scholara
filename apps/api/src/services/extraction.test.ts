import { describe, it, expect, vi } from 'vitest';
import {
  aiFactsSchema,
  aiExtractionSchema,
  type AiExtraction,
} from '@scholara/shared';
import {
  groundedExtraction,
  publishableDraft,
  reviewDraft,
  extractSource,
} from './extraction';
const empty = () =>
  Object.fromEntries(Object.keys(aiFactsSchema.shape).map((k) => [k, null]));
function fixture(): AiExtraction {
  return aiExtractionSchema.parse({
    facts: {
      ...empty(),
      title: 'Sample Fictional Award',
      providerName: 'Sample University',
      providerType: 'UNIVERSITY',
      hostCountry: 'DE',
      hostRegion: 'EUROPE',
      degreeLevels: ['MASTER'],
      fundingType: 'FULL',
      summary: 'Fictional scholarship used only by tests.',
      description: 'Fictional scholarship fixture. Do not apply.',
      officialUrl: 'https://example.com/award',
      openToAfricanStudents: true,
      isRolling: false,
      englishRequirement: 'NOT_SPECIFIED',
    },
    intakeYear: null,
    confidence: 0.95,
    evidence: [],
  });
}
describe('grounded scholarship extraction', () => {
  it('requires unknown facts as null and rejects editorial fields', () => {
    const f = fixture();
    expect(f.facts.minGpa).toBeNull();
    expect(() =>
      aiExtractionSchema.parse({
        ...f,
        facts: { ...f.facts, status: 'PUBLISHED' },
      }),
    ).toThrow();
    expect(() => aiExtractionSchema.parse({ ...f, facts: {} })).toThrow();
  });
  it('removes invented GPA, amounts, links and years even when confidence is high', () => {
    const f = fixture();
    f.facts.minGpa = 3.5;
    f.intakeYear = 2028;
    f.facts.coveredItems = [
      {
        category: 'STIPEND',
        label: 'Test stipend',
        amount: 5000,
        currency: 'USD',
      },
    ];
    const { result, warnings } = groundedExtraction(
      f,
      'There is a fictional scholarship.',
    );
    expect(result.facts.minGpa).toBeNull();
    expect(result.facts.officialUrl).toBeNull();
    expect(result.intakeYear).toBeNull();
    expect(result.facts.coveredItems?.[0].amount).toBeNull();
    expect(warnings.length).toBeGreaterThan(3);
  });
  it('accepts exact source evidence for numeric facts and complete dates', () => {
    const f = fixture();
    f.facts.minGpa = 3.5;
    f.facts.deadline = '2027-01-31T00:00:00.000Z';
    f.evidence = [
      { field: 'minGpa', quote: 'Minimum GPA 3.5' },
      { field: 'deadline', quote: 'Deadline: 31 January 2027' },
      { field: 'officialUrl', quote: 'https://example.com/award' },
    ];
    const { result, warnings } = groundedExtraction(
      f,
      'Minimum GPA 3.5. Deadline: 31 January 2027. https://example.com/award',
    );
    expect(result.facts.minGpa).toBe(3.5);
    expect(result.facts.deadline).not.toBeNull();
    expect(warnings).toEqual([]);
  });
  it('does not accept an evidence quote absent from the source', () => {
    const f = fixture();
    f.facts.maxAge = 30;
    f.evidence = [{ field: 'maxAge', quote: 'Maximum age 30' }];
    expect(
      groundedExtraction(f, 'No age specified').result.facts.maxAge,
    ).toBeNull();
  });
  it('keeps Magic Paste as an unsaved draft with server-owned provenance', () => {
    const data = reviewDraft(
      fixture(),
      'https://example.com/source',
      'AI_MAGIC_PASTE',
    );
    expect(data.status).toBe('DRAFT');
    expect(data.source).toBe('AI_MAGIC_PASTE');
    expect(data.sourceUrl).toBe('https://example.com/source');
    expect(data).not.toHaveProperty('id');
  });
  it('rejects low confidence and missing required classifications', () => {
    const f = fixture();
    f.confidence = 0.5;
    expect(() => publishableDraft(f, 'https://example.com')).toThrow(
      /confidence/,
    );
    f.confidence = 0.95;
    f.facts.fundingType = null;
    expect(() => publishableDraft(f, 'https://example.com')).toThrow(
      /fundingType/,
    );
  });
  it('does not infer a full scholarship from a source with no facts', async () => {
    const result = {
      ...fixture(),
      facts: { ...fixture().facts, officialUrl: null, deadline: null },
    };
    const extract = vi.fn().mockResolvedValue(result);
    const data = await extractSource(
      'An ambiguous source',
      'https://example.com',
      undefined,
      { extract },
    );
    expect(data.result.facts.deadline).toBeNull();
  });
  it('rejects copied source paragraphs and invented numeric claims in prose', () => {
    const f = fixture();
    f.facts.description =
      'This fictional scholarship source paragraph has enough words to test direct copying of published prose into an extracted description without rewriting anything.';
    let data = groundedExtraction(f, f.facts.description);
    expect(data.result.facts.description).toBeNull();
    f.facts.description = 'The award pays 98765 dollars every month.';
    data = groundedExtraction(f, 'Amount not specified');
    expect(data.result.facts.description).toBeNull();
  });
  it('does not insert expired applications as newly discovered opportunities', () => {
    const f = fixture();
    f.facts.deadline = '2020-01-01T00:00:00.000Z';
    expect(() => publishableDraft(f, 'https://example.com')).toThrow(
      /deadline has passed/,
    );
  });
});
