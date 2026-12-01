import { prisma } from '../db';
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
      select: { slug: true, updatedAt: true },
    }),
  async facets() {
    const where = {
      status: 'PUBLISHED' as const,
      OR: [
        { isRolling: true },
        { deadline: null },
        { deadline: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
      ],
    };
    const [hostCountries, fundingTypes] = await Promise.all([
      prisma.scholarship.groupBy({ by: ['hostCountry'], where, _count: true }),
      prisma.scholarship.groupBy({ by: ['fundingType'], where, _count: true }),
    ]);
    return { hostCountries, fundingTypes };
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
