import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { countryRegionMap, type ScholarshipFilters } from '@scholara/shared';
export function buildWhere(
  f: ScholarshipFilters,
  admin = false,
): Prisma.ScholarshipWhereInput {
  const AND: Prisma.ScholarshipWhereInput[] = [];
  if (!admin)
    AND.push({
      status: 'PUBLISHED',
      OR: [
        { isRolling: true },
        { deadline: null },
        { deadline: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
      ],
    });
  else if (f.status) AND.push({ status: f.status });
  if (f.q)
    AND.push({
      OR: ['title', 'summary', 'providerName'].map((field) => ({
        [field]: { contains: f.q, mode: 'insensitive' },
      })),
    });
  if (f.hostCountry) AND.push({ hostCountry: f.hostCountry });
  if (f.degreeLevel) AND.push({ degreeLevels: { has: f.degreeLevel } });
  if (f.fundingType) AND.push({ fundingType: f.fundingType });
  if (f.englishRequirement)
    AND.push({
      englishRequirement:
        f.englishRequirement === 'NOT_REQUIRED'
          ? { in: ['WAIVED', 'ALTERNATIVE_ACCEPTED'] }
          : f.englishRequirement,
    });
  if (f.openToAfricanStudents)
    AND.push({ openToAfricanStudents: f.openToAfricanStudents === 'true' });
  if (f.region)
    AND.push({
      OR: [
        { eligibleRegions: { has: f.region } },
        { eligibleRegions: { has: 'GLOBAL' } },
      ],
    });
  // Nationality filtering must know the country region; never assume all nationalities are African.
  if (f.nationality) {
    const region = countryRegionMap.get(f.nationality);
    AND.push({
      NOT: { excludedCountries: { has: f.nationality } },
      OR: [
        { eligibleCountries: { has: f.nationality } },
        { eligibleRegions: { has: 'GLOBAL' } },
        ...(region ? [{ eligibleRegions: { has: region } }] : []),
        ...(region === 'AFRICA' ? [{ openToAfricanStudents: true }] : []),
      ],
    });
  }
  if (f.deadlineWindow && f.deadlineWindow !== 'open')
    AND.push({
      deadline: {
        gte: new Date(new Date().toISOString().slice(0, 10)),
        lte: new Date(
          Date.now() +
            (f.deadlineWindow === 'closing-soon' ? 14 : 90) * 86400000,
        ),
      },
    });
  return { AND };
}
export const scholarshipRepository = {
  async list(f: ScholarshipFilters, admin = false) {
    const where = buildWhere(f, admin);
    const [items, total] = await prisma.$transaction([
      prisma.scholarship.findMany({
        where,
        skip: (f.page - 1) * f.limit,
        take: f.limit,
        orderBy:
          f.sort === 'deadline'
            ? { deadline: { sort: 'asc', nulls: 'last' } }
            : { createdAt: 'desc' },
      }),
      prisma.scholarship.count({ where }),
    ]);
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
