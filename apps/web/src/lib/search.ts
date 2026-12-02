import {
  degreeOptions,
  filterSchema,
  countrySlug,
  type ScholarshipFilters,
} from '@scholara/shared';
export type SearchParams = Record<string, string | string[] | undefined>;
export const fundingOptions = [
  { value: 'FULL', slug: 'fully-funded', label: 'Fully Funded' },
  { value: 'PARTIAL', slug: 'partial', label: 'Partial Funding' },
  { value: 'TUITION_ONLY', slug: 'tuition-only', label: 'Tuition Only' },
  { value: 'STIPEND_ONLY', slug: 'stipend-only', label: 'Stipend Only' },
];
export const englishOptions = [
  { value: 'REQUIRED', slug: 'required', label: 'Required' },
  {
    value: 'NOT_REQUIRED',
    slug: 'not-required',
    label: 'Waived / alternative proof',
  },
  { value: 'WAIVED', slug: 'waived', label: 'Waived / Not Required' },
  {
    value: 'ALTERNATIVE_ACCEPTED',
    slug: 'alternative-accepted',
    label: 'Alternative proof accepted',
  },
  { value: 'NOT_SPECIFIED', slug: 'not-specified', label: 'Not specified' },
];
export function parseSearch(
  params: SearchParams,
  locked: Partial<ScholarshipFilters> = {},
) {
  const raw: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (
      first &&
      [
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
        'nationality',
        'region',
      ].includes(key)
    )
      raw[key] = first;
  }
  const input: Record<string, unknown> = { ...raw, ...locked };
  if (raw.degreeLevel && !locked.degreeLevel)
    input.degreeLevel =
      degreeOptions.find(
        (v) => v.slug === raw.degreeLevel || v.value === raw.degreeLevel,
      )?.value ?? raw.degreeLevel;
  if (raw.fundingType)
    input.fundingType =
      fundingOptions.find(
        (v) => v.slug === raw.fundingType || v.value === raw.fundingType,
      )?.value ?? raw.fundingType;
  if (raw.englishRequirement)
    input.englishRequirement =
      englishOptions.find(
        (v) =>
          v.slug === raw.englishRequirement ||
          v.value === raw.englishRequirement,
      )?.value ?? raw.englishRequirement;
  const result = filterSchema.safeParse(input);
  const filters = result.success ? result.data : filterSchema.parse(locked);
  const query = searchQuery(filters);
  return {
    filters,
    query,
    error: result.success
      ? null
      : 'Some filters were invalid. Please select the available options and try again.',
  };
}
export function searchQuery(f: ScholarshipFilters) {
  const q = new URLSearchParams();
  if (f.q) q.set('q', f.q);
  if (f.hostCountry) q.set('hostCountry', countrySlug(f.hostCountry));
  if (f.nationality) q.set('nationality', countrySlug(f.nationality));
  if (f.region) q.set('region', f.region);
  if (f.degreeLevel)
    q.set(
      'degreeLevel',
      degreeOptions.find((v) => v.value === f.degreeLevel)!.slug,
    );
  if (f.fundingType)
    q.set(
      'fundingType',
      fundingOptions.find((v) => v.value === f.fundingType)!.slug,
    );
  if (f.englishRequirement)
    q.set(
      'englishRequirement',
      englishOptions.find((v) => v.value === f.englishRequirement)!.slug,
    );
  if (f.openToAfricanStudents === 'true')
    q.set('openToAfricanStudents', 'true');
  if (f.deadlineWindow) q.set('deadlineWindow', f.deadlineWindow);
  if (f.sort !== 'newest') q.set('sort', f.sort);
  if (f.page > 1) q.set('page', String(f.page));
  if (f.limit !== 20) q.set('limit', String(f.limit));
  return q;
}
export function apiQuery(filters: ScholarshipFilters) {
  return new URLSearchParams(
    Object.entries(filters)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, String(v)]),
  );
}
