import { prisma } from '../db';
import { buildWhere } from './scholarships';
import type { ScholarshipFilters } from '@scholara/shared';
export const publishingRepository = {
  sitemap: () =>
    prisma.scholarship.findMany({
      where: {
        status: 'PUBLISHED',
        isSample: false,
        OR: [
          { isRolling: true },
          { deadline: null },
          {
            deadline: { gte: new Date(new Date().toISOString().slice(0, 10)) },
          },
        ],
      },
      select: {
        slug: true,
        updatedAt: true,
        hostCountry: true,
        degreeLevels: true,
      },
    }),
  async facets(filters: ScholarshipFilters) {
    const [hostCountries, fundingTypes, englishRequirements, degrees] =
      await Promise.all([
        prisma.scholarship.groupBy({
          by: ['hostCountry'],
          where: buildWhere({ ...filters, hostCountry: undefined }),
          _count: true,
        }),
        prisma.scholarship.groupBy({
          by: ['fundingType'],
          where: buildWhere({ ...filters, fundingType: undefined }),
          _count: true,
        }),
        prisma.scholarship.groupBy({
          by: ['englishRequirement'],
          where: buildWhere({ ...filters, englishRequirement: undefined }),
          _count: true,
        }),
        prisma.scholarship.groupBy({
          by: ['degreeLevels'],
          where: buildWhere({ ...filters, degreeLevel: undefined }),
          _count: true,
        }),
      ]);
    const degreeLevels: Record<string, number> = {};
    for (const row of degrees)
      for (const degree of row.degreeLevels)
        degreeLevels[degree] = (degreeLevels[degree] ?? 0) + row._count;
    return { hostCountries, fundingTypes, englishRequirements, degreeLevels };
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
