import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { scholarshipInputSchema } from '@scholara/shared';
import { dedupeKey } from '../src/utils/dedupe';
const prisma = new PrismaClient();
async function main() {
  await prisma.siteSetting.upsert({
    where: { key: 'autoPublish' },
    create: { key: 'autoPublish', value: false },
    update: {},
  });
  for (let i = 1; i <= 10; i++) {
    const data = scholarshipInputSchema.parse({
      title: `Sample University Master's Award ${i} (FAKE DEMO)`,
      slug: `sample-university-masters-award-${i}`,
      providerName: `Sample University ${i}`,
      providerType: 'UNIVERSITY',
      hostCountry: ['DE', 'GB', 'FR', 'ZA', 'CA'][i % 5],
      hostRegion:
        i % 5 === 3 ? 'AFRICA' : i % 5 === 4 ? 'NORTH_AMERICA' : 'EUROPE',
      degreeLevels: [i % 2 ? 'MASTER' : 'PHD'],
      fieldsOfStudy: ['All fields'],
      fundingType: i % 2 ? 'FULL' : 'PARTIAL',
      summary:
        'FAKE SAMPLE: Demonstration only. This is not a real scholarship or application opportunity.',
      description:
        '# Fake sample scholarship\n\nThis fictional award exists only to demonstrate the Scholara editor. Do not apply or make payments. All details are placeholders.',
      coveredItems: [
        {
          category: 'TUITION',
          label: 'Sample tuition support — not a real offer',
        },
      ],
      outOfPocketItems: [
        { category: 'VISA', label: 'Sample visa cost — amount unknown' },
      ],
      englishRequirement: i % 2 ? 'WAIVED' : 'ALTERNATIVE_ACCEPTED',
      englishNotes: 'Fictional requirement for demonstration only',
      openToAfricanStudents: true,
      eligibleRegions: ['GLOBAL'],
      isRolling: true,
      officialUrl: 'https://example.com/not-a-real-scholarship',
      requiredDocuments: [
        { key: 'transcript', label: 'Sample transcript', required: true },
        {
          key: 'statement',
          label: 'Sample personal statement',
          required: true,
        },
      ],
      tags: ['fake', 'sample'],
      status: i <= 7 ? 'PUBLISHED' : 'DRAFT',
      isSample: true,
    });
    await prisma.scholarship.upsert({
      where: { slug: data.slug },
      update: {},
      create: {
        ...data,
        deadline: null,
        dedupeKey: dedupeKey(data),
        publishedAt: i <= 7 ? new Date() : null,
      },
    });
  }
}
main().finally(() => prisma.$disconnect());
