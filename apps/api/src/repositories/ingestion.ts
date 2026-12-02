import { prisma } from '../db';
import { Prisma } from '@prisma/client';
import { dedupeKey, normalizeSource, similarity } from '../utils/dedupe';
import { z } from '@scholara/shared';
import type { IngestionSourceInput, ScholarshipInput } from '@scholara/shared';
export const ingestionRepository = {
  sources: () =>
    prisma.ingestionSource.findMany({ orderBy: { name: 'asc' }, take: 100 }),
  enabled: () =>
    prisma.ingestionSource.findMany({
      where: { enabled: true },
      orderBy: { lastRunAt: { sort: 'asc', nulls: 'first' } },
      take: 5,
    }),
  createSource: (data: IngestionSourceInput) =>
    prisma.ingestionSource.create({ data }),
  updateSource: (id: string, data: IngestionSourceInput) =>
    prisma.ingestionSource.update({ where: { id }, data }),
  removeSource: (id: string) =>
    prisma.ingestionSource.delete({ where: { id } }),
  runs: () =>
    prisma.ingestionRun.findMany({
      take: 30,
      orderBy: { startedAt: 'desc' },
      include: { source: { select: { name: true } } },
    }),
  start: (sourceId: string) =>
    prisma.ingestionRun.create({ data: { sourceId } }),
  async finish(
    id: string,
    sourceId: string,
    data: {
      fetched: number;
      extracted: number;
      duplicates: number;
      failed: number;
      errors: { code: string; item: number; fingerprint?: string }[];
    },
  ) {
    await prisma.$transaction([
      prisma.ingestionRun.update({
        where: { id },
        data: { ...data, finishedAt: new Date() },
      }),
      prisma.ingestionSource.updateMany({
        where: { id: sourceId },
        data: { lastRunAt: new Date() },
      }),
    ]);
  },
  async recentFailures(sourceId: string) {
    const runs = await prisma.ingestionRun.findMany({
      where: { sourceId, startedAt: { gte: new Date(Date.now() - 86400000) } },
      orderBy: { startedAt: 'desc' },
      take: 10,
      select: { errors: true },
    });
    const fingerprints = new Set<string>();
    for (const run of runs) {
      const data = z
        .array(z.object({ fingerprint: z.string().optional() }))
        .safeParse(run.errors);
      if (data.success)
        for (const error of data.data)
          if (error.fingerprint) fingerprints.add(error.fingerprint);
    }
    return fingerprints;
  },
  knownSource: (sourceUrl: string) =>
    prisma.scholarship.findUnique({
      where: { sourceUrl: normalizeSource(sourceUrl) },
      select: { id: true },
    }),
  async duplicate(input: ScholarshipInput) {
    const exact = await prisma.scholarship.findFirst({
      where: {
        OR: [
          { dedupeKey: dedupeKey(input) },
          ...(input.sourceUrl
            ? [{ sourceUrl: normalizeSource(input.sourceUrl) }]
            : []),
        ],
      },
      select: { id: true },
    });
    if (exact) return true;
    // Bounded country candidates; conservative fuzzy matching avoids merging unrelated awards.
    const candidates = await prisma.scholarship.findMany({
      where: { hostCountry: input.hostCountry },
      select: {
        title: true,
        providerName: true,
        intakeYear: true,
        deadline: true,
      },
      take: 500,
      orderBy: { createdAt: 'desc' },
    });
    const year = input.intakeYear ?? input.deadline?.slice(0, 4);
    return candidates.some((c) => {
      const oldYear = c.intakeYear ?? c.deadline?.getUTCFullYear();
      return (
        (!year || !oldYear || String(year) === String(oldYear)) &&
        similarity(c.providerName, input.providerName) >= 0.9 &&
        similarity(c.title, input.title) >= 0.9
      );
    });
  },
  insert: (input: ScholarshipInput, verified: boolean) =>
    prisma.scholarship.create({
      data: {
        ...input,
        slug:
          input.source === 'AI_PIPELINE'
            ? input.slug + '-' + dedupeKey(input).slice(0, 12)
            : input.slug,
        sourceUrl: input.sourceUrl ? normalizeSource(input.sourceUrl) : null,
        deadline: input.deadline ? new Date(input.deadline) : null,
        dedupeKey: dedupeKey(input),
        publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
        linkVerifiedAt: verified ? new Date() : null,
        linkCheckFailedAt: verified ? null : new Date(),
      },
    }),
  async links() {
    return prisma.$queryRaw<{ id: string; officialUrl: string }[]>(
      Prisma.sql`SELECT "id","officialUrl" FROM "Scholarship" WHERE "status"='PUBLISHED' AND NOT "isSample" AND GREATEST(COALESCE("linkVerifiedAt",'1970-01-01'::timestamp),COALESCE("linkCheckFailedAt",'1970-01-01'::timestamp))<NOW()-INTERVAL '7 days' ORDER BY GREATEST(COALESCE("linkVerifiedAt",'1970-01-01'::timestamp),COALESCE("linkCheckFailedAt",'1970-01-01'::timestamp)) ASC LIMIT 20`,
    );
  },
  linkResult: (id: string, officialUrl: string, success: boolean) =>
    prisma.scholarship.updateMany({
      where: { id, officialUrl },
      data: success
        ? { linkVerifiedAt: new Date(), linkCheckFailedAt: null }
        : { linkCheckFailedAt: new Date() },
    }),
};
