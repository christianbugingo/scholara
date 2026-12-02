import { createHash } from 'node:crypto';
import Parser from 'rss-parser';
import { Prisma } from '@prisma/client';
import { config } from '../config';
import { ingestionRepository as repo } from '../repositories/ingestion';
import { publishingRepository } from '../repositories/publishing';
import { safeFetch, publicUrl } from './safe-fetch';
import { cleanPage, crawl, scraperLinks } from './crawler';
import { extractSource, publishableDraft } from './extraction';
import { normalizeSource } from '../utils/dedupe';
import { revalidate } from './revalidate';
import { AppError } from '../errors';
export async function verifyLink(url: string, signal?: AbortSignal) {
  try {
    let response = await safeFetch(url, { method: 'HEAD', signal });
    if ([403, 405, 501].includes(response.status))
      response = await safeFetch(url, { signal });
    return response.status >= 200 && response.status < 300;
  } catch {
    signal?.throwIfAborted();
    return false;
  }
}
export async function ingest(signal: AbortSignal) {
  const sources = await repo.enabled();
  if (
    sources.length &&
    (config.LLM_PROVIDER === 'groq'
      ? !config.GROQ_API_KEY
      : !config.GEMINI_API_KEY && !config.GROQ_API_KEY)
  )
    throw new AppError(503, 'Configure an AI provider before ingestion');
  const totals = {
    fetched: 0,
    extracted: 0,
    duplicates: 0,
    failed: 0,
    sources: 0,
  };
  let remaining = config.INGESTION_MAX_ITEMS;
  for (const source of sources) {
    if (signal.aborted || remaining <= 0) break;
    const run = await repo.start(source.id);
    const stats = {
      fetched: 0,
      extracted: 0,
      duplicates: 0,
      failed: 0,
      errors: [] as { code: string; item: number; fingerprint?: string }[],
    };
    try {
      const page = await crawl(source.url, signal);
      const links =
        source.type === 'RSS'
          ? (await new Parser().parseString(page.body)).items
              .map((item) => item.link)
              .filter((v): v is string => !!v)
          : scraperLinks(page.body, page.url);
      const candidates = [
        ...new Set(
          (links.length ? links : source.type === 'SCRAPER' ? [page.url] : [])
            .map((link) => {
              try {
                return normalizeSource(
                  publicUrl(new URL(link, page.url).href).href,
                );
              } catch {
                return '';
              }
            })
            .filter(Boolean),
        ),
      ].slice(0, 50);
      const recentFailures = await repo.recentFailures(source.id);
      for (const [index, url] of candidates.entries()) {
        const fingerprint = createHash('sha256').update(url).digest('hex');
        if (recentFailures.has(fingerprint)) continue;
        if (remaining <= 0 || signal.aborted) break;
        stats.fetched++;
        try {
          if (await repo.knownSource(url)) {
            stats.duplicates++;
            continue;
          }
          const item = url === page.url ? page : await crawl(url, signal);
          if (await repo.knownSource(item.url)) {
            stats.duplicates++;
            continue;
          }
          remaining--;
          const { result, warnings } = await extractSource(
            cleanPage(item.body, item.url),
            item.url,
            signal,
          );
          // Evidence stripping warrants human handling, never silent unattended publication.
          if (warnings.length)
            throw new AppError(422, 'Source evidence is incomplete');
          const input = publishableDraft(result, item.url);
          if (await repo.duplicate(input)) {
            stats.duplicates++;
            continue;
          }
          const verified = await verifyLink(input.officialUrl, signal);
          const auto = (await publishingRepository.setting())?.value === true;
          input.status = auto && verified ? 'PUBLISHED' : 'PENDING_REVIEW';
          signal.throwIfAborted();
          try {
            await repo.insert(input, verified);
            stats.extracted++;
          } catch (error) {
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === 'P2002'
            )
              stats.duplicates++;
            else throw error;
          }
        } catch (error) {
          stats.failed++;
          stats.errors.push({
            code: signal.aborted
              ? 'JOB_BUDGET_EXCEEDED'
              : error instanceof AppError && error.status === 422
                ? 'REQUIRES_REVIEW'
                : 'EXTRACTION_FAILED',
            item: index,
            fingerprint,
          });
        }
      }
    } catch {
      stats.failed++;
      stats.errors.push({
        code: signal.aborted ? 'JOB_BUDGET_EXCEEDED' : 'SOURCE_FAILED',
        item: -1,
      });
    } finally {
      await repo.finish(run.id, source.id, stats);
      totals.sources++;
      for (const key of [
        'fetched',
        'extracted',
        'duplicates',
        'failed',
      ] as const)
        totals[key] += stats[key];
    }
  }
  if (totals.extracted) await revalidate();
  return { ...totals, budgetExceeded: signal.aborted };
}
export async function verifyLinks(signal: AbortSignal) {
  const items = await repo.links();
  let checked = 0,
    failed = 0;
  for (const item of items) {
    if (signal.aborted) break;
    try {
      const valid = await verifyLink(item.officialUrl, signal);
      signal.throwIfAborted();
      await repo.linkResult(item.id, item.officialUrl, valid);
      checked++;
      if (!valid) failed++;
    } catch {
      if (signal.aborted) break;
      throw new AppError(502, 'Link verification failed');
    }
  }
  if (checked) await revalidate();
  return { checked, failed, budgetExceeded: signal.aborted };
}
