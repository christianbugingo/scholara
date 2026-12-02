import { z } from 'zod';
import { countryRegionMap, findCountry } from './geography';
export * from './geography';
export const degreeLevels = [
  'BACHELOR',
  'MASTER',
  'PHD',
  'POSTDOC',
  'FELLOWSHIP',
  'INTERNSHIP',
] as const;
export const statuses = [
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'ARCHIVED',
] as const;
export const isoCountry = z
  .string()
  .regex(/^[A-Z]{2}$/, 'Use ISO alpha-2 country codes')
  .refine((v) => countryRegionMap.has(v), 'Unknown ISO alpha-2 country');
export const safeUrl = z
  .string()
  .url()
  .max(2048)
  .refine(
    (v) => ['http:', 'https:'].includes(new URL(v).protocol),
    'HTTP(S) URL required',
  );
export const costItemSchema = z
  .object({
    category: z.enum([
      'TUITION',
      'STIPEND',
      'APPLICATION_FEE',
      'VISA',
      'HEALTH_INSURANCE',
      'FLIGHTS',
      'ACCOMMODATION',
      'OTHER',
    ]),
    label: z.string().min(1).max(200),
    amount: z.number().nonnegative().nullable().optional(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullable()
      .optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict();
export const documentSchema = z
  .object({
    key: z
      .string()
      .regex(/^[a-z0-9_-]+$/)
      .max(80),
    label: z.string().min(1).max(200),
    required: z.boolean(),
    notes: z.string().max(2000).optional(),
  })
  .strict();
export const scholarshipFields = z
  .object({
    title: z.string().trim().min(5).max(250),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(180),
    providerName: z.string().trim().min(2).max(200),
    providerType: z.enum([
      'UNIVERSITY',
      'GOVERNMENT',
      'FOUNDATION',
      'ORGANIZATION',
      'OTHER',
    ]),
    hostCountry: isoCountry,
    hostRegion: z.enum([
      'AFRICA',
      'EUROPE',
      'ASIA',
      'NORTH_AMERICA',
      'SOUTH_AMERICA',
      'OCEANIA',
      'GLOBAL',
    ]),
    degreeLevels: z.array(z.enum(degreeLevels)).min(1),
    fieldsOfStudy: z.array(z.string().min(1).max(100)).max(100).default([]),
    fundingType: z.enum(['FULL', 'PARTIAL', 'TUITION_ONLY', 'STIPEND_ONLY']),
    summary: z.string().min(10).max(600),
    description: z.string().min(20).max(100000),
    coveredItems: z.array(costItemSchema).max(50).default([]),
    outOfPocketItems: z.array(costItemSchema).max(50).default([]),
    englishRequirement: z.enum([
      'REQUIRED',
      'WAIVED',
      'ALTERNATIVE_ACCEPTED',
      'NOT_SPECIFIED',
    ]),
    englishNotes: z.string().max(3000).nullable().default(null),
    minGpa: z.number().nonnegative().nullable().default(null),
    gpaScale: z.number().positive().nullable().default(null),
    maxAge: z.number().int().positive().max(120).nullable().default(null),
    minWorkExperienceYears: z
      .number()
      .nonnegative()
      .max(80)
      .nullable()
      .default(null),
    openToAfricanStudents: z.boolean().default(false),
    eligibleRegions: z
      .array(
        z.enum([
          'AFRICA',
          'EUROPE',
          'ASIA',
          'NORTH_AMERICA',
          'SOUTH_AMERICA',
          'OCEANIA',
          'GLOBAL',
        ]),
      )
      .default([]),
    eligibleCountries: z.array(isoCountry).default([]),
    excludedCountries: z.array(isoCountry).default([]),
    deadline: z.string().datetime().nullable().default(null),
    isRolling: z.boolean().default(false),
    officialUrl: safeUrl,
    requiredDocuments: z.array(documentSchema).max(50).default([]),
    bannerImageUrl: safeUrl.nullable().default(null),
    tags: z.array(z.string().min(1).max(60)).max(40).default([]),
    status: z.enum(statuses).default('DRAFT'),
    source: z
      .enum(['MANUAL', 'AI_MAGIC_PASTE', 'AI_PIPELINE'])
      .default('MANUAL'),
    sourceUrl: safeUrl.nullable().default(null),
    aiConfidence: z.number().min(0).max(1).nullable().default(null),
    isSample: z.boolean().default(false),
  })
  .strict();
export const scholarshipInputSchema = scholarshipFields.superRefine(
  (v, ctx) => {
    if (v.isRolling && v.deadline)
      ctx.addIssue({
        code: 'custom',
        path: ['deadline'],
        message: 'Rolling awards cannot have a fixed deadline',
      });
    if (v.minGpa !== null && (v.gpaScale === null || v.minGpa > v.gpaScale))
      ctx.addIssue({
        code: 'custom',
        path: ['minGpa'],
        message: 'GPA must not exceed the supplied GPA scale',
      });
    if (
      new Set(v.requiredDocuments.map((d) => d.key)).size !==
      v.requiredDocuments.length
    )
      ctx.addIssue({
        code: 'custom',
        path: ['requiredDocuments'],
        message: 'Document keys must be unique',
      });
    if (v.eligibleCountries.some((c) => v.excludedCountries.includes(c)))
      ctx.addIssue({
        code: 'custom',
        path: ['excludedCountries'],
        message: 'Eligible and excluded countries overlap',
      });
  },
);
export const loginSchema = z
  .object({
    email: z
      .string()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    password: z.string().min(1).max(256),
  })
  .strict();
export const idSchema = z.string().cuid();
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(180);
export const filterSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().max(200).optional(),
    status: z.enum(statuses).optional(),
    nationality: z
      .preprocess(
        (v) => (typeof v === 'string' ? (findCountry(v)?.code ?? v) : v),
        isoCountry,
      )
      .optional(),
    region: z
      .enum([
        'AFRICA',
        'EUROPE',
        'ASIA',
        'NORTH_AMERICA',
        'SOUTH_AMERICA',
        'OCEANIA',
        'GLOBAL',
      ])
      .optional(),
    degreeLevel: z.enum(degreeLevels).optional(),
    hostCountry: z
      .preprocess(
        (v) => (typeof v === 'string' ? (findCountry(v)?.code ?? v) : v),
        isoCountry,
      )
      .optional(),
    fundingType: scholarshipFields.shape.fundingType.optional(),
    englishRequirement: z
      .union([
        scholarshipFields.shape.englishRequirement,
        z.literal('NOT_REQUIRED'),
      ])
      .optional(),
    openToAfricanStudents: z.enum(['true', 'false']).optional(),
    deadlineWindow: z
      .enum(['closing-soon', 'next-3-months', 'open'])
      .optional(),
    sort: z.enum(['newest', 'deadline']).default('newest'),
  })
  .strict();
export const settingsSchema = z.object({ autoPublish: z.boolean() }).strict();
export const bulkSchema = z
  .object({ ids: z.array(idSchema).min(1).max(100) })
  .strict();
export type ScholarshipInput = z.infer<typeof scholarshipInputSchema>;
export type ScholarshipFilters = z.infer<typeof filterSchema>;
export type Scholarship = ScholarshipInput & {
  id: string;
  dedupeKey: string;
  linkVerifiedAt: string | null;
  linkCheckFailedAt?: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
export type ScholarshipPage = {
  items: Scholarship[];
  total: number;
  page: number;
  limit: number;
};

export const moderationActionSchema = z.enum(['approve', 'reject']);
export const jobNameSchema = z.enum([
  'ingest',
  'deadline-alerts',
  'verify-links',
]);

// Export the same runtime error constructor across CommonJS / ESM boundaries.
export { ZodError } from 'zod';

export const degreeOptions = [
  { value: 'BACHELOR', slug: 'bachelors', label: "Bachelor's" },
  { value: 'MASTER', slug: 'masters', label: "Master's" },
  { value: 'PHD', slug: 'phd', label: 'PhD' },
  { value: 'FELLOWSHIP', slug: 'fellowship', label: 'Fellowship' },
  { value: 'POSTDOC', slug: 'postdoctoral', label: 'Postdoctoral' },
  { value: 'INTERNSHIP', slug: 'internship', label: 'Internship' },
] as const;
export const fundingLabels = {
  FULL: 'Fully Funded',
  PARTIAL: 'Partial Funding',
  TUITION_ONLY: 'Tuition Only',
  STIPEND_ONLY: 'Stipend Only',
};
export const englishLabels = {
  REQUIRED: 'English proof required',
  WAIVED: 'English proof waived',
  ALTERNATIVE_ACCEPTED: 'Alternative proof accepted',
  NOT_SPECIFIED: 'Not specified',
};

export const scholarshipEventSchema = z
  .object({ type: z.enum(['VIEW', 'OUTBOUND_CLICK']) })
  .strict();

export function isOfficialLinkVerified(item: {
  isSample: boolean;
  linkVerifiedAt: string | null;
  linkCheckFailedAt?: string | null;
}) {
  if (item.isSample || !item.linkVerifiedAt) return false;
  const checked = Date.parse(item.linkVerifiedAt);
  return (
    Number.isFinite(checked) &&
    (!item.linkCheckFailedAt || Date.parse(item.linkCheckFailedAt) < checked)
  );
}
