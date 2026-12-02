import { prisma } from '../db';
import { buildSearchWhere } from './search';
import { Prisma } from '@prisma/client';
import { utcDay } from '@scholara/shared';
import type { ScholarshipFilters } from '@scholara/shared';
export const publishingRepository = {
  async sitemap() {
    const today = utcDay();
    const grace = new Date(today);
    grace.setUTCDate(grace.getUTCDate() - 30);
    const [scholarships, active] = await Promise.all([
      prisma.scholarship.findMany({
        where: {
          status: 'PUBLISHED',
          isSample: false,
          OR: [
            { isRolling: true },
            { deadline: null },
            { deadline: { gte: grace } },
          ],
        },
        select: {
          slug: true,
          updatedAt: true,
          hostCountry: true,
          degreeLevels: true,
        },
      }),
      prisma.scholarship.findMany({
        where: {
          status: 'PUBLISHED',
          isSample: false,
          OR: [
            { isRolling: true },
            { deadline: null },
            { deadline: { gte: today } },
          ],
        },
        select: {
          hostCountry: true,
          degreeLevels: true,
          openToAfricanStudents: true,
          eligibleRegions: true,
        },
      }),
    ]);
    return {
      scholarships,
      robots: { disallow: ['/admin', '/api/'] },
      countries: [...new Set(active.map((s) => s.hostCountry))],
      degrees: [...new Set(active.flatMap((s) => s.degreeLevels))],
      africa: active.some(
        (s) =>
          s.openToAfricanStudents ||
          s.eligibleRegions.includes('AFRICA') ||
          s.eligibleRegions.includes('GLOBAL'),
      ),
    };
  },
  async facets(filters: ScholarshipFilters) {
    const where = buildSearchWhere(filters);
    const [hostCountries, fundingTypes, englishRequirements, degrees] =
      await Promise.all([
        prisma.$queryRaw<{ hostCountry: string; _count: number }[]>(
          Prisma.sql`SELECT s."hostCountry",count(*)::int AS "_count" FROM "Scholarship" s WHERE ${where} GROUP BY s."hostCountry"`,
        ),
        prisma.$queryRaw<{ fundingType: string; _count: number }[]>(
          Prisma.sql`SELECT s."fundingType",count(*)::int AS "_count" FROM "Scholarship" s WHERE ${where} GROUP BY s."fundingType"`,
        ),
        prisma.$queryRaw<{ englishRequirement: string; _count: number }[]>(
          Prisma.sql`SELECT s."englishRequirement",count(*)::int AS "_count" FROM "Scholarship" s WHERE ${where} GROUP BY s."englishRequirement"`,
        ),
        prisma.$queryRaw<{ degree: string; count: number }[]>(
          Prisma.sql`SELECT degree::text,count(DISTINCT s."id")::int AS count FROM "Scholarship" s CROSS JOIN LATERAL unnest(s."degreeLevels") degree WHERE ${where} GROUP BY degree`,
        ),
      ]);
    return {
      hostCountries,
      fundingTypes,
      englishRequirements,
      degreeLevels: Object.fromEntries(degrees.map((d) => [d.degree, d.count])),
    };
  },
  pending: (limit: number) =>
    prisma.scholarship.findMany({
      where: { status: 'PENDING_REVIEW' },
      take: limit,
      orderBy: { createdAt: 'asc' },
    }),
  moderate: (ids: string[], approve: boolean) =>
    prisma.scholarship.updateMany({
      where: { id: { in: ids }, status: 'PENDING_REVIEW' },
      data: {
        status: approve ? 'PUBLISHED' : 'DRAFT',
        ...(approve ? { publishedAt: new Date() } : {}),
      },
    }),
  setting: () =>
    prisma.siteSetting.findUnique({ where: { key: 'autoPublish' } }),
  saveSetting: (value: boolean) =>
    prisma.siteSetting.upsert({
      where: { key: 'autoPublish' },
      create: { key: 'autoPublish', value },
      update: { value },
    }),
  async analytics() {
    const [statuses, events] = await Promise.all([
      prisma.scholarship.groupBy({ by: ['status'], _count: true }),
      prisma.scholarshipEvent.groupBy({
        by: ['type'],
        where: { createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
        _count: true,
      }),
    ]);
    return { statuses, events, windowDays: 30 };
  },
};
