import { Prisma, type Scholarship } from '@prisma/client';
import { buildSearchWhere, searchOrder } from './search';
import { prisma } from '../db';
import { utcDay, type ScholarshipFilters } from '@scholara/shared';
export const scholarshipRepository = {
  related: (
    item: Pick<Scholarship, 'id' | 'hostCountry' | 'degreeLevels' | 'isSample'>,
  ) =>
    prisma.scholarship.findMany({
      where: {
        id: { not: item.id },
        status: 'PUBLISHED',
        isSample: item.isSample,
        AND: [
          {
            OR: [
              { hostCountry: item.hostCountry },
              { degreeLevels: { hasSome: item.degreeLevels } },
            ],
          },
          {
            OR: [
              { isRolling: true },
              { deadline: null },
              { deadline: { gte: utcDay() } },
            ],
          },
        ],
      },
      take: 3,
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
    }),
  async list(f: ScholarshipFilters, admin = false) {
    const where = buildSearchWhere(f, admin);
    const [items, counts] = await prisma.$transaction([
      prisma.$queryRaw<Scholarship[]>(
        Prisma.sql`SELECT s.* FROM "Scholarship" s WHERE ${where} ORDER BY ${searchOrder(f)} LIMIT ${f.limit} OFFSET ${(f.page - 1) * f.limit}`,
      ),
      prisma.$queryRaw<{ total: bigint }[]>(
        Prisma.sql`SELECT count(*) AS total FROM "Scholarship" s WHERE ${where}`,
      ),
    ]);
    const total = Number(counts[0]?.total ?? 0);
    return { items, total, page: f.page, limit: f.limit };
  },
  byId: (id: string) => prisma.scholarship.findUnique({ where: { id } }),
  bySlug: (slug: string) => prisma.scholarship.findUnique({ where: { slug } }),
  create: (data: Prisma.ScholarshipCreateInput) =>
    prisma.scholarship.create({ data }),
  update: (id: string, data: Prisma.ScholarshipUpdateInput) =>
    prisma.scholarship.update({ where: { id }, data }),
  remove: (id: string) => prisma.scholarship.delete({ where: { id } }),
};
