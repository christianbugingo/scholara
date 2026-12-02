import {
  degreeOptions,
  filterSchema,
  countrySlug,
  type ScholarshipFilters,
} from '@scholara/shared';
export type SearchParams = Record<string, string | string[] | undefined>;
export const fundingOptions = [
  { value: 'FULL', slug: 'fully-funded', label: 'Fully funded' },
  { value: 'PARTIAL', slug: 'partial', label: 'Partial funding' },
  { value: 'TUITION_ONLY', slug: 'tuition-only', label: 'Tuition only' },
  { value: 'STIPEND_ONLY', slug: 'stipend-only', label: 'Stipend only' },
];
export const englishOptions = [
  { value: 'REQUIRED', slug: 'required', label: 'Required' },
  {
    value: 'WAIVED',
    slug: 'waived',
    label: 'IELTS not required (includes alternatives)',
  },
  {
    value: 'ALTERNATIVE_ACCEPTED',
    slug: 'alternative-accepted',
    label: 'Alternative proof accepted',
  },
];
export function parseSearch(
  params: SearchParams,
  locked: Partial<ScholarshipFilters> = {},
) {
  const input: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (
      ![
        'q',
        'page',
        'limit',
        'sort',
        'hostCountry',
        'degreeLevel',
        'fundingType',
        'englishRequirement',
        'deadlineWindow',
        'openToAfricanStudents',
        'eligibleCountry',
        'eligibleRegion',
        'nationality',
        'region',
      ].includes(key)
    )
      continue;
    if (Array.isArray(value)) {
      const values = value.filter(Boolean);
      if (values.length) input[key] = values;
    } else if (value) input[key] = value;
  }
  for (const [key, options] of [
    ['degreeLevel', degreeOptions],
    ['fundingType', fundingOptions],
  ] as const) {
    const v = input[key];
    if (v)
      input[key] = (Array.isArray(v) ? v : String(v).split(',')).map(
        (x) => options.find((o) => o.slug === x || o.value === x)?.value ?? x,
      );
  }
  if (typeof input.englishRequirement === 'string')
    input.englishRequirement =
      englishOptions.find(
        (o) =>
          o.slug === input.englishRequirement ||
          o.value === input.englishRequirement,
      )?.value ??
      (input.englishRequirement === 'not-required'
        ? 'WAIVED'
        : input.englishRequirement === 'not-specified'
          ? 'NOT_SPECIFIED'
          : input.englishRequirement);
  Object.assign(input, locked);
  const parsed = filterSchema.safeParse(input);
  const filters = parsed.success ? parsed.data : filterSchema.parse(locked);
  return {
    filters,
    query: searchQuery(filters),
    error: parsed.success
      ? null
      : 'Some filters were invalid. Select the available options and try again.',
  };
}
export function searchQuery(f: ScholarshipFilters) {
  const q = new URLSearchParams();
  if (f.q) q.set('q', f.q);
  for (const c of f.hostCountry) q.append('hostCountry', countrySlug(c));
  for (const d of f.degreeLevel)
    q.append('degreeLevel', degreeOptions.find((v) => v.value === d)!.slug);
  for (const fund of f.fundingType)
    q.append('fundingType', fundingOptions.find((v) => v.value === fund)!.slug);
  if (f.eligibleCountry)
    q.set('eligibleCountry', countrySlug(f.eligibleCountry));
  if (f.eligibleRegion) q.set('eligibleRegion', f.eligibleRegion);
  if (f.englishRequirement)
    q.set(
      'englishRequirement',
      englishOptions.find((v) => v.value === f.englishRequirement)?.slug ??
        f.englishRequirement,
    );
  if (f.openToAfricanStudents !== undefined)
    q.set('openToAfricanStudents', String(f.openToAfricanStudents));
  if (f.deadlineWindow) q.set('deadlineWindow', f.deadlineWindow);
  if (f.sort !== (f.q ? 'relevance' : 'newest')) q.set('sort', f.sort);
  if (f.page > 1) q.set('page', String(f.page));
  if (f.limit !== 20) q.set('limit', String(f.limit));
  return q;
}
export function apiQuery(f: ScholarshipFilters) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(f)) {
    if (value === undefined || key === 'nationality' || key === 'region')
      continue;
    if (Array.isArray(value)) for (const item of value) q.append(key, item);
    else q.set(key, String(value));
  }
  return q;
}
export function removeFilter(
  query: URLSearchParams,
  key: string,
  value?: string,
) {
  const next = new URLSearchParams(query);
  if (value !== undefined) {
    const values = next.getAll(key).filter((v) => v !== value);
    next.delete(key);
    for (const v of values) next.append(key, v);
  } else next.delete(key);
  next.delete('page');
  return next;
}

export function rawSearchQuery(params: SearchParams) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) for (const item of value) query.append(key, item);
    else if (value !== undefined) query.append(key, value);
  }
  return query;
}
