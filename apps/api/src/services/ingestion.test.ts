import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('../repositories/ingestion', () => ({
  ingestionRepository: {
    enabled: vi.fn(),
    recentFailures: vi.fn(),
    start: vi.fn(),
    finish: vi.fn(),
    knownSource: vi.fn(),
    duplicate: vi.fn(),
    insert: vi.fn(),
    links: vi.fn(),
    linkResult: vi.fn(),
  },
}));
vi.mock('../repositories/publishing', () => ({
  publishingRepository: { setting: vi.fn() },
}));
vi.mock('./crawler', () => ({
  crawl: vi.fn(),
  cleanPage: vi.fn().mockReturnValue('source text'),
  scraperLinks: vi.fn().mockReturnValue(['https://source.example/award']),
}));
vi.mock('./extraction', async () => {
  const actual =
    await vi.importActual<typeof import('./extraction')>('./extraction');
  return { ...actual, extractSource: vi.fn() };
});
vi.mock('./safe-fetch', async () => {
  const actual =
    await vi.importActual<typeof import('./safe-fetch')>('./safe-fetch');
  return { ...actual, safeFetch: vi.fn() };
});
vi.mock('./revalidate', () => ({
  revalidate: vi.fn().mockResolvedValue(true),
}));
import { aiFactsSchema, aiExtractionSchema } from '@scholara/shared';
import { ingestionRepository as repo } from '../repositories/ingestion';
import { publishingRepository } from '../repositories/publishing';
import { crawl, scraperLinks } from './crawler';
import { extractSource } from './extraction';
import { safeFetch } from './safe-fetch';
import { ingest, verifyLinks, verifyLink } from './ingestion';
import { config } from '../config';
const original = { ...config };
afterEach(() => Object.assign(config, original));
beforeEach(() => {
  vi.clearAllMocks();
  config.GEMINI_API_KEY = 'synthetic';
  config.INGESTION_MAX_ITEMS = 1;
  vi.mocked(repo.enabled).mockResolvedValue([
    {
      id: 'source',
      name: 'Fictional test source',
      url: 'https://source.example/awards',
      type: 'SCRAPER',
      enabled: true,
      lastRunAt: null,
    },
  ]);
  vi.mocked(repo.start).mockResolvedValue({ id: 'run' } as Awaited<
    ReturnType<typeof repo.start>
  >);
  vi.mocked(repo.recentFailures).mockResolvedValue(new Set());
  vi.mocked(repo.knownSource).mockResolvedValue(null);
  vi.mocked(repo.duplicate).mockResolvedValue(false);
  vi.mocked(scraperLinks).mockReturnValue(['https://source.example/award']);
  vi.mocked(crawl).mockImplementation(async (url) => ({
    url,
    status: 200,
    headers: {},
    body: '<main>Fictional scholarship data</main>',
  }));
  vi.mocked(safeFetch).mockResolvedValue({
    url: 'https://official.example/award',
    status: 200,
    headers: {},
    body: '',
  });
  vi.mocked(publishingRepository.setting).mockResolvedValue(null);
  const result = aiExtractionSchema.parse({
    facts: {
      ...Object.fromEntries(
        Object.keys(aiFactsSchema.shape).map((k) => [k, null]),
      ),
      title: 'Sample Fictional Award',
      providerName: 'Sample University',
      providerType: 'UNIVERSITY',
      hostCountry: 'DE',
      hostRegion: 'EUROPE',
      degreeLevels: ['MASTER'],
      fundingType: 'FULL',
      summary: 'Fictional scholarship for tests only.',
      description: 'This fictional scholarship is not an opportunity.',
      officialUrl: 'https://official.example/award',
      openToAfricanStudents: true,
      isRolling: false,
      englishRequirement: 'NOT_SPECIFIED',
    },
    intakeYear: 2027,
    confidence: 0.95,
    evidence: [],
  });
  vi.mocked(extractSource).mockResolvedValue({ result, warnings: [] });
});
describe('bounded ingestion and link jobs', () => {
  it('sends valid AI items to moderation by default and records run totals', async () => {
    const totals = await ingest(AbortSignal.timeout(5000));
    expect(totals.extracted).toBe(1);
    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'PENDING_REVIEW',
        source: 'AI_PIPELINE',
        intakeYear: 2027,
      }),
      true,
    );
    expect(repo.finish).toHaveBeenCalledWith(
      'run',
      'source',
      expect.objectContaining({ extracted: 1, failed: 0 }),
    );
  });
  it('publishes only when enabled and the official link succeeds', async () => {
    vi.mocked(publishingRepository.setting).mockResolvedValue({
      value: true,
    } as Awaited<ReturnType<typeof publishingRepository.setting>>);
    await ingest(AbortSignal.timeout(5000));
    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PUBLISHED' }),
      true,
    );
  });
  it('keeps failed official links in review even when autoPublish is on', async () => {
    vi.mocked(publishingRepository.setting).mockResolvedValue({
      value: true,
    } as Awaited<ReturnType<typeof publishingRepository.setting>>);
    vi.mocked(safeFetch).mockResolvedValue({
      url: 'https://official.example/award',
      status: 404,
      headers: {},
      body: '',
    });
    await ingest(AbortSignal.timeout(5000));
    expect(repo.insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING_REVIEW' }),
      false,
    );
  });
  it('rejects low confidence and persists a sanitized error code', async () => {
    const data = await vi.mocked(extractSource)(
      'test',
      'https://source.example',
    );
    data.result.confidence = 0.2;
    await ingest(AbortSignal.timeout(5000));
    expect(repo.insert).not.toHaveBeenCalled();
    expect(repo.finish).toHaveBeenCalledWith(
      'run',
      'source',
      expect.objectContaining({
        failed: 1,
        errors: [expect.objectContaining({ code: 'REQUIRES_REVIEW', item: 0 })],
      }),
    );
  });
  it('does not consume the extraction quota on already-known sources', async () => {
    vi.mocked(scraperLinks).mockReturnValue([
      'https://source.example/known',
      'https://source.example/new',
    ]);
    vi.mocked(repo.knownSource).mockImplementation(async (url) =>
      url.endsWith('/known') ? { id: 'old' } : null,
    );
    const totals = await ingest(AbortSignal.timeout(5000));
    expect(totals.duplicates).toBe(1);
    expect(totals.extracted).toBe(1);
  });
  it('skips exact/fuzzy duplicates before verification and insert', async () => {
    vi.mocked(repo.duplicate).mockResolvedValue(true);
    expect((await ingest(AbortSignal.timeout(5000))).duplicates).toBe(1);
    expect(repo.insert).not.toHaveBeenCalled();
    expect(safeFetch).not.toHaveBeenCalled();
  });
  it('does not publish evidence-stripped facts', async () => {
    const data = await vi.mocked(extractSource)(
      'test',
      'https://source.example',
    );
    data.warnings = ['unsupported amount'];
    await ingest(AbortSignal.timeout(5000));
    expect(repo.insert).not.toHaveBeenCalled();
  });
  it('falls back from unsupported HEAD to GET', async () => {
    vi.mocked(safeFetch)
      .mockResolvedValueOnce({
        url: 'https://official.example',
        status: 405,
        headers: {},
        body: '',
      })
      .mockResolvedValueOnce({
        url: 'https://official.example',
        status: 200,
        headers: {},
        body: '',
      });
    expect(await verifyLink('https://official.example')).toBe(true);
    expect(safeFetch).toHaveBeenCalledTimes(2);
  });
  it('updates verification by id and unchanged URL and flags failed checks', async () => {
    vi.mocked(repo.links).mockResolvedValue([
      { id: 'one', officialUrl: 'https://official.example' },
    ]);
    vi.mocked(safeFetch).mockResolvedValue({
      url: 'https://official.example',
      status: 404,
      headers: {},
      body: '',
    });
    expect(await verifyLinks(AbortSignal.timeout(5000))).toEqual({
      checked: 1,
      failed: 1,
      budgetExceeded: false,
    });
    expect(repo.linkResult).toHaveBeenCalledWith(
      'one',
      'https://official.example',
      false,
    );
  });
  it('stops on an expired budget without making new requests', async () => {
    const result = await ingest(AbortSignal.abort());
    expect(result.budgetExceeded).toBe(true);
    expect(crawl).not.toHaveBeenCalled();
  });
  it('reads RSS links through rss-parser and canonicalizes tracking parameters', async () => {
    vi.mocked(repo.enabled).mockResolvedValue([
      {
        id: 'source',
        name: 'Test RSS',
        url: 'https://source.example/feed',
        type: 'RSS',
        enabled: true,
        lastRunAt: null,
      },
    ]);
    vi.mocked(crawl).mockImplementation(async (url) => ({
      url,
      status: 200,
      headers: {},
      body: url.endsWith('/feed')
        ? '<rss version="2.0"><channel><title>Test</title><description>Fake test feed</description><link>https://source.example</link><item><title>Fake award</title><link>https://source.example/award?utm_source=test</link></item></channel></rss>'
        : '<main>Fake source</main>',
    }));
    expect((await ingest(AbortSignal.timeout(5000))).extracted).toBe(1);
    expect(repo.knownSource).toHaveBeenCalledWith(
      'https://source.example/award',
    );
  });
  it('does not request recently failed candidates during their retry cooldown', async () => {
    const { createHash } = await import('node:crypto');
    vi.mocked(repo.recentFailures).mockResolvedValue(
      new Set([
        createHash('sha256')
          .update('https://source.example/award')
          .digest('hex'),
      ]),
    );
    await ingest(AbortSignal.timeout(5000));
    expect(extractSource).not.toHaveBeenCalled();
    expect(repo.insert).not.toHaveBeenCalled();
  });
});
