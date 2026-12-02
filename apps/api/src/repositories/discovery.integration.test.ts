import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
vi.mock('../db', async () => {
  const { PrismaClient } = await import('@prisma/client');
  const url =
    process.env.TEST_DATABASE_URL ??
    'postgresql://unused:unused@localhost/unused';
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw new Error('Integration tests require an isolated local database');
  return { prisma: new PrismaClient({ datasources: { db: { url } } }) };
});
import { prisma } from '../db';
import { scholarshipRepository } from './scholarships';
import { publishingRepository } from './publishing';
import { filterSchema, utcDay } from '@scholara/shared';
const prefix = 'sample-integration-' + Date.now();
const token = 'zzscholarafilterfixture';
describe.runIf(!!process.env.TEST_DATABASE_URL)(
  'PostgreSQL discovery and facet counts',
  () => {
    beforeAll(async () => {
      const now = utcDay();
      for (const [i, hostCountry, degree, funding, english, days, status] of [
        [0, 'DE', 'MASTER', 'FULL', 'WAIVED', 5, 'PUBLISHED'],
        [1, 'GB', 'PHD', 'PARTIAL', 'ALTERNATIVE_ACCEPTED', 20, 'PUBLISHED'],
        [2, 'CA', 'BACHELOR', 'TUITION_ONLY', 'REQUIRED', null, 'PUBLISHED'],
        [3, 'DE', 'MASTER', 'FULL', 'WAIVED', -2, 'PUBLISHED'],
        [4, 'DE', 'MASTER', 'FULL', 'WAIVED', 10, 'DRAFT'],
      ] as const) {
        const deadline =
          days === null ? null : new Date(now.getTime() + days * 86400000);
        await prisma.scholarship.create({
          data: {
            slug: prefix + '-' + i,
            title:
              (i === 0 ? token + ' ' : '') + 'Sample integration award ' + i,
            providerName:
              i === 1 ? 'providertokenonly' : 'Sample Integration University',
            providerType: 'UNIVERSITY',
            hostCountry,
            hostRegion: hostCountry === 'CA' ? 'NORTH_AMERICA' : 'EUROPE',
            degreeLevels: [degree],
            fieldsOfStudy: i === 0 ? ['fieldtokenonly'] : ['Test studies'],
            fundingType: funding,
            summary:
              'summarytokenonly fictional scholarship fixture, not a real opportunity.',
            description:
              'Fake integration scholarship. No applications or payments.',
            englishRequirement: english,
            eligibleRegions: i === 0 ? ['AFRICA'] : i === 1 ? ['GLOBAL'] : [],
            eligibleCountries: i === 2 ? ['NG'] : [],
            excludedCountries: i === 1 ? ['NG'] : [],
            openToAfricanStudents: i < 2,
            deadline,
            isRolling: days === null,
            officialUrl: 'https://example.com/not-real',
            tags: [token, ...(i === 2 ? ['tagtokenonly'] : [])],
            status,
            isSample: true,
            dedupeKey: prefix + '-' + i,
            publishedAt: new Date(),
            coveredItems: [],
            outOfPocketItems: [],
            requiredDocuments: [],
          },
        });
      }
    });
    afterAll(async () => {
      await prisma.scholarship.deleteMany({
        where: { slug: { startsWith: prefix } },
      });
      await prisma.$disconnect();
    });
    it('hides drafts and expired awards, returns totals and paginates stably', async () => {
      const page = await scholarshipRepository.list(
        filterSchema.parse({ q: token, limit: 1 }),
      );
      expect(page.total).toBe(3);
      expect(page.items).toHaveLength(1);
      expect(page.items[0].slug).toBe(prefix + '-0');
      const next = await scholarshipRepository.list(
        filterSchema.parse({ q: token, limit: 1, page: 2 }),
      );
      expect(next.items[0].id).not.toBe(page.items[0].id);
    });
    it.each([
      'providertokenonly',
      'fieldtokenonly',
      'tagtokenonly',
      'summarytokenonly',
    ])('searches indexed text field %s', async (q) => {
      const result = await scholarshipRepository.list(
        filterSchema.parse({ q }),
      );
      expect(result.total).toBeGreaterThan(0);
      expect(result.items.every((s) => s.isSample)).toBe(true);
    });
    it('combines multi-country, multi-degree, funding and IELTS-not-required filters', async () => {
      const result = await scholarshipRepository.list(
        filterSchema.parse({
          q: token,
          hostCountry: ['DE', 'GB'],
          degreeLevel: ['MASTER', 'PHD'],
          fundingType: ['FULL', 'PARTIAL'],
          englishRequirement: 'WAIVED',
          deadlineWindow: 'closingSoon',
        }),
      );
      expect(result.total).toBe(2);
    });
    it('respects exclusions before regional or worldwide eligibility', async () => {
      const result = await scholarshipRepository.list(
        filterSchema.parse({ q: token, eligibleCountry: 'NG' }),
      );
      expect(result.total).toBe(2);
      expect(result.items.some((s) => s.hostCountry === 'GB')).toBe(false);
    });
    it('returns counts restricted to every active filter', async () => {
      const counts = await publishingRepository.facets(
        filterSchema.parse({ q: token, degreeLevel: 'MASTER' }),
      );
      expect(counts.hostCountries).toEqual([{ hostCountry: 'DE', _count: 1 }]);
      expect(counts.degreeLevels).toEqual({ MASTER: 1 });
      expect(counts.fundingTypes).toEqual([{ fundingType: 'FULL', _count: 1 }]);
    });
    it('separates rolling and closing windows', async () => {
      expect(
        (
          await scholarshipRepository.list(
            filterSchema.parse({ q: token, deadlineWindow: 'rolling' }),
          )
        ).total,
      ).toBe(1);
      expect(
        (
          await scholarshipRepository.list(
            filterSchema.parse({ q: token, deadlineWindow: 'closingSoon' }),
          )
        ).total,
      ).toBe(2);
    });
    it('does not interpret query punctuation as SQL', async () => {
      await scholarshipRepository.list(
        filterSchema.parse({ q: "'; DROP TABLE scholarship; --" }),
      );
      expect(
        await prisma.scholarship.count({
          where: { slug: { startsWith: prefix } },
        }),
      ).toBe(5);
    });
  },
);
