import type { FilterFacets, ScholarshipFilters } from '@scholara/shared';
const ttl = 15000;
const entries = new Map<
  string,
  { expires: number; value: Promise<FilterFacets> }
>();
export function clearFacetCache() {
  entries.clear();
}
export async function cachedFacets(
  filters: ScholarshipFilters,
  load: () => Promise<FilterFacets>,
  now = Date.now(),
) {
  const key = JSON.stringify({
    ...filters,
    page: 1,
    limit: 20,
    sort: 'newest',
    hostCountry: [...filters.hostCountry].sort(),
    degreeLevel: [...filters.degreeLevel].sort(),
    fundingType: [...filters.fundingType].sort(),
  });
  const cached = entries.get(key);
  if (cached && cached.expires > now) return cached.value;
  if (entries.size >= 100) entries.delete(entries.keys().next().value!);
  const value = load();
  entries.set(key, { expires: now + ttl, value });
  try {
    return await value;
  } catch (error) {
    if (entries.get(key)?.value === value) entries.delete(key);
    throw error;
  }
}
