import { describe, it, expect, vi, afterAll } from 'vitest';
vi.mock('../db', async () => {
  const { PrismaClient } = await import('@prisma/client');
  const url =
    process.env.TEST_DATABASE_URL ?? 'postgresql://unused@localhost/unused';
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Use isolated localhost PostgreSQL');
  return { prisma: new PrismaClient({ datasources: { db: { url } } }) };
});
import { prisma } from '../db';
import { scholarshipInputSchema } from '@scholara/shared';
import { withJobLock } from '../services/job-lock';
import { ingestionRepository as repo } from './ingestion';
const prefix = 'sample-phase3-' + Date.now();
describe.runIf(!!process.env.TEST_DATABASE_URL)(
  'database ingestion history and leases',
  () => {
    afterAll(async () => {
      await prisma.scholarship.deleteMany({
        where: { slug: { startsWith: prefix } },
      });
      await prisma.ingestionRun.deleteMany({
        where: { source: { name: prefix } },
      });
      await prisma.ingestionSource.deleteMany({ where: { name: prefix } });
      await prisma.jobLock.deleteMany({
        where: { name: { startsWith: prefix } },
      });
      await prisma.$disconnect();
    });
    it('prevents concurrent runs, then releases only the owning token', async () => {
      let release!: () => void;
      let entered!: () => void;
      const started = new Promise<void>((resolve) => {
        entered = resolve;
      });
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      const first = withJobLock(prefix, async () => {
        entered();
        await held;
        return 'done';
      });
      await started;
      try {
        await expect(withJobLock(prefix, async () => 0)).rejects.toThrow(
          /already running/,
        );
      } finally {
        release();
      }
      expect(await first).toBe('done');
      expect(
        await prisma.jobLock.findUnique({ where: { name: prefix } }),
      ).toBeNull();
    });
    it('records counts and source timestamps, retaining history after source deletion', async () => {
      const source = await repo.createSource({
        name: prefix,
        url: 'https://example.com/' + prefix,
        type: 'RSS',
        enabled: false,
      });
      const run = await repo.start(source.id);
      await repo.finish(run.id, source.id, {
        fetched: 3,
        extracted: 1,
        duplicates: 1,
        failed: 1,
        errors: [{ code: 'REQUIRES_REVIEW', item: 2 }],
      });
      const saved = await prisma.ingestionRun.findUniqueOrThrow({
        where: { id: run.id },
      });
      expect(saved.finishedAt).not.toBeNull();
      expect(saved.extracted).toBe(1);
      expect(
        (
          await prisma.ingestionSource.findUniqueOrThrow({
            where: { id: source.id },
          })
        ).lastRunAt,
      ).not.toBeNull();
      await repo.removeSource(source.id);
      expect(
        (await prisma.ingestionRun.findUniqueOrThrow({ where: { id: run.id } }))
          .sourceId,
      ).toBeNull();
      await prisma.ingestionRun.delete({ where: { id: run.id } });
    });
    it('releases its lease even when work fails', async () => {
      await expect(
        withJobLock(prefix, async () => {
          throw new Error('test failure');
        }),
      ).rejects.toThrow('test failure');
      expect(
        await prisma.jobLock.findUnique({ where: { name: prefix } }),
      ).toBeNull();
    });
    it('persists intake years and detects fuzzy duplicates while keeping distinct cycles', async () => {
      const input = scholarshipInputSchema.parse({
        title: 'Sample Fictional Intake Award ' + prefix,
        slug: prefix + '-award',
        providerName: 'Sample Integration School',
        providerType: 'UNIVERSITY',
        hostCountry: 'DE',
        hostRegion: 'EUROPE',
        degreeLevels: ['MASTER'],
        fundingType: 'FULL',
        summary: 'Fictional database fixture only.',
        description: 'Fictional test scholarship, not an opportunity.',
        officialUrl: 'https://example.com/fake',
        source: 'AI_PIPELINE',
        sourceUrl: 'https://example.com/' + prefix,
        intakeYear: 2027,
        isSample: true,
        status: 'PENDING_REVIEW',
        englishRequirement: 'NOT_SPECIFIED',
      });
      const saved = await repo.insert(input, false);
      expect(saved.intakeYear).toBe(2027);
      expect(saved.status).toBe('PENDING_REVIEW');
      expect(saved.slug).toMatch(/-[a-f0-9]{12}$/);
      const similar = {
        ...input,
        title: input.title + 's',
        providerName: 'Sample Integration Schoool',
        sourceUrl: 'https://example.com/' + prefix + '-other',
      };
      expect(await repo.duplicate(similar)).toBe(true);
      expect(await repo.duplicate({ ...similar, intakeYear: 2028 })).toBe(
        false,
      );
      await prisma.scholarship.update({
        where: { id: saved.id },
        data: { officialUrl: 'https://example.com/new' },
      });
      expect(
        (await repo.linkResult(saved.id, input.officialUrl, true)).count,
      ).toBe(0);
      expect(
        (
          await prisma.scholarship.findUniqueOrThrow({
            where: { id: saved.id },
          })
        ).linkVerifiedAt,
      ).toBeNull();
    });
  },
);
