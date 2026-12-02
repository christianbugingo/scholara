import {
  aiExtractionSchema,
  utcDay,
  scholarshipInputSchema,
  type AiExtraction,
  type ScholarshipInput,
  magicPasteSchema,
  z,
} from '@scholara/shared';
import { llmProvider, type LlmProvider } from '../providers/llm';
import { cleanPage, crawl } from './crawler';
import { publicUrl } from './safe-fetch';
import { config } from '../config';
import { AppError } from '../errors';
const normalized = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
export function groundedExtraction(raw: AiExtraction, text: string) {
  const result = aiExtractionSchema.parse(raw);
  const source = normalized(text);
  const warnings: string[] = [];
  // Reject copied passages rather than persisting source paragraphs as original prose.
  for (const key of ['summary', 'description'] as const) {
    const prose = result.facts[key];
    if (!prose) continue;
    const words = normalized(prose).split(' ');
    const copied = words.some(
      (_, i) =>
        i + 18 <= words.length &&
        source.includes(words.slice(i, i + 18).join(' ')),
    );
    const numbers = [...prose.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) =>
      m[0].replaceAll(',', ''),
    );
    const sourceNumbers = new Set(
      [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) =>
        m[0].replaceAll(',', ''),
      ),
    );
    if (copied || numbers.some((n) => !sourceNumbers.has(n))) {
      result.facts[key] = null;
      warnings.push(
        key + ': copied passage or unsupported numeric claim removed',
      );
    }
  }

  const proof = (field: string, value: string | number) => {
    const entry = result.evidence.find(
      (e) => e.field === field && source.includes(normalized(e.quote)),
    );
    if (!entry) return false;
    if (typeof value === 'number')
      return [...entry.quote.matchAll(/\d[\d,]*(?:\.\d+)?/g)].some(
        (m) => Number(m[0].replaceAll(',', '')) === value,
      );
    if (field === 'deadline') {
      const q = entry.quote;
      const dateTokens =
        q.match(
          /\d{4}-\d{2}-\d{2}|\b\d{1,2}[ /-]+[A-Za-z]{3,9}[ ,/-]+\d{4}\b|\b[A-Za-z]{3,9} +\d{1,2},? +\d{4}\b/g,
        ) ?? [];
      return dateTokens.some((d) => {
        const parsed = Date.parse(d + ' UTC');
        return (
          Number.isFinite(parsed) &&
          new Date(parsed).toISOString().slice(0, 10) === value.slice(0, 10)
        );
      });
    }
    if (field === 'officialUrl')
      return entry.quote.includes(value) && text.includes(value);
    return normalized(entry.quote).includes(normalized(value));
  };
  for (const field of [
    'minGpa',
    'gpaScale',
    'maxAge',
    'minWorkExperienceYears',
    'deadline',
    'officialUrl',
  ] as const) {
    const value = result.facts[field];
    if (value !== null && !proof(field, value)) {
      Object.assign(result.facts, { [field]: null });
      warnings.push(field + ': unsupported source evidence removed');
    }
  }
  if (result.intakeYear !== null && !proof('intakeYear', result.intakeYear)) {
    result.intakeYear = null;
    warnings.push('intakeYear: unsupported evidence removed');
  }
  for (const kind of ['coveredItems', 'outOfPocketItems'] as const)
    result.facts[kind]?.forEach((item, i) => {
      for (const field of ['amount', 'currency'] as const) {
        const value = item[field];
        if (value != null && !proof(`${kind}.${i}.${field}`, value)) {
          Object.assign(item, { [field]: null });
          warnings.push(`${kind}.${i}.${field}: unsupported evidence removed`);
        }
      }
    });
  if (result.facts.isRolling === true && result.facts.deadline) {
    result.facts.deadline = null;
    warnings.push(
      'Conflicting rolling and fixed deadlines; fixed date removed',
    );
  }
  return { result, warnings };
}
export function slugify(title: string) {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 150)
    .replace(/-$/, '');
}
export function reviewDraft(
  result: AiExtraction,
  sourceUrl: string,
  kind: 'AI_MAGIC_PASTE' | 'AI_PIPELINE',
) {
  const facts = Object.fromEntries(
    Object.entries(result.facts).filter(([, value]) => value !== null),
  );
  return {
    ...facts,
    englishRequirement: result.facts.englishRequirement ?? 'NOT_SPECIFIED',
    slug: result.facts.title ? slugify(result.facts.title) : '',
    source: kind,
    sourceUrl,
    intakeYear: result.intakeYear,
    aiConfidence: result.confidence,
    status: 'DRAFT',
    isSample: false,
    bannerImageUrl: null,
  };
}
export function publishableDraft(result: AiExtraction, sourceUrl: string) {
  if (result.confidence < config.AI_MIN_CONFIDENCE)
    throw new AppError(422, 'Extraction confidence below threshold');
  // Unknown required classification/eligibility fields cannot be silently defaulted.
  for (const key of [
    'title',
    'providerName',
    'providerType',
    'hostCountry',
    'hostRegion',
    'degreeLevels',
    'fundingType',
    'summary',
    'description',
    'officialUrl',
    'openToAfricanStudents',
    'isRolling',
  ] as const)
    if (result.facts[key] === null)
      throw new AppError(422, 'Required source facts are missing: ' + key);
  const parsed = scholarshipInputSchema.safeParse(
    reviewDraft(result, sourceUrl, 'AI_PIPELINE'),
  );
  if (!parsed.success)
    throw new AppError(422, 'Extracted scholarship requires manual correction');
  if (parsed.data.deadline && new Date(parsed.data.deadline) < utcDay())
    throw new AppError(422, 'Extracted scholarship deadline has passed');
  return parsed.data;
}
export async function extractSource(
  text: string,
  sourceUrl: string,
  signal?: AbortSignal,
  provider: LlmProvider = llmProvider(),
) {
  signal?.throwIfAborted();
  return groundedExtraction(
    await provider.extract({ text, sourceUrl, signal }),
    text,
  );
}
export async function magicPaste(input: z.infer<typeof magicPasteSchema>) {
  const signal = AbortSignal.timeout(55000);
  let sourceUrl = publicUrl(input.url ?? input.sourceUrl!).href;
  let text = input.text;
  if (!text) {
    const page = await crawl(sourceUrl, signal);
    sourceUrl = page.url;
    text = cleanPage(page.body, page.url);
  }
  if (text.length < 40)
    throw new AppError(422, 'Not enough source text to extract a scholarship');
  const { result, warnings } = await extractSource(text, sourceUrl, signal);
  if (result.confidence < config.AI_MIN_CONFIDENCE)
    throw new AppError(
      422,
      'Extraction confidence below threshold. Use manual entry or a clearer official source.',
    );
  const draft = reviewDraft(result, sourceUrl, 'AI_MAGIC_PASTE');
  const missing = Object.entries(result.facts)
    .filter(([, v]) => v === null)
    .map(([k]) => k);
  return {
    draft,
    warnings,
    missing,
    intakeYear: result.intakeYear,
    confidence: result.confidence,
  };
}
export type AiDraft = Partial<ScholarshipInput>;
