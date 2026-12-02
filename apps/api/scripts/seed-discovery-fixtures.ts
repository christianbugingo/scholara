import 'dotenv/config';
import { prisma } from '../src/db';
async function main() {
  const host = new URL(process.env.DATABASE_URL ?? '').hostname;
  if (
    process.env.ALLOW_TEST_FIXTURES !== 'true' ||
    !['localhost', '127.0.0.1'].includes(host)
  )
    throw new Error(
      'Test fixtures are restricted to an explicitly enabled local database.',
    );
  const original = await prisma.scholarship.findFirstOrThrow({
    where: { isSample: true },
  });
  const {
    id: _id,
    createdAt: _created,
    updatedAt: _updated,
    ...base
  } = original;
  void _id;
  void _created;
  void _updated;
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  yesterday.setUTCHours(0, 0, 0, 0);
  const future = new Date();
  future.setUTCDate(future.getUTCDate() + 7);
  future.setUTCHours(0, 0, 0, 0);
  for (const fixture of [
    {
      slug: 'sample-phase2-closed',
      title: 'FAKE TEST FIXTURE — recently closed award',
      deadline: yesterday,
      degreeLevels: ['MASTER'] as const,
      hostCountry: 'DE',
    },
    {
      slug: 'sample-phase2-expired',
      title: 'FAKE TEST FIXTURE — expired award',
      deadline: new Date('2000-01-01'),
      degreeLevels: ['MASTER'] as const,
      hostCountry: 'DE',
    },
    {
      slug: 'sample-phase2-fellowship',
      title: 'FAKE TEST FIXTURE — Türkiye Fellowship',
      deadline: future,
      degreeLevels: ['FELLOWSHIP'] as const,
      hostCountry: 'TR',
    },
  ]) {
    const data = {
      ...base,
      ...fixture,
      degreeLevels: [...fixture.degreeLevels],
      providerName: 'Fictional Test Provider',
      dedupeKey: fixture.slug,
      sourceUrl: null,
      status: 'PUBLISHED' as const,
      isRolling: false,
      isSample: true,
      hostRegion:
        fixture.hostCountry === 'TR' ? ('ASIA' as const) : ('EUROPE' as const),
      openToAfricanStudents: true,
      fundingType: 'FULL' as const,
      englishRequirement: 'WAIVED' as const,
      publishedAt: new Date(),
      coveredItems: [],
      outOfPocketItems: [],
      requiredDocuments: [],
    };
    await prisma.scholarship.upsert({
      where: { slug: fixture.slug },
      create: data,
      update: data,
    });
  }
  console.log('Created labeled local-only expired and Fellowship fixtures.');
}
main()
  .catch(() => {
    console.error('Local test fixture setup failed.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
