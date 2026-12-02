import { beforeEach, describe, it, expect, vi } from 'vitest';
import { filterSchema, type FilterFacets } from '@scholara/shared';
import { cachedFacets, clearFacetCache } from './facet-cache';
const value: FilterFacets = {
  hostCountries: [{ hostCountry: 'DE', _count: 2 }],
  fundingTypes: [],
  englishRequirements: [],
  degreeLevels: { MASTER: 2 },
};
beforeEach(clearFacetCache);
describe('short-lived facet caching', () => {
  it('coalesces requests, ignores pagination and expires after 15 seconds', async () => {
    const load = vi.fn().mockResolvedValue(value);
    await cachedFacets(filterSchema.parse({ hostCountry: 'DE' }), load, 0);
    await cachedFacets(
      filterSchema.parse({ hostCountry: 'DE', page: 2 }),
      load,
      100,
    );
    expect(load).toHaveBeenCalledTimes(1);
    await cachedFacets(filterSchema.parse({ hostCountry: 'DE' }), load, 15001);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('does not mix differently filtered counts or cache rejected queries', async () => {
    const load = vi.fn().mockResolvedValue(value);
    await cachedFacets(filterSchema.parse({ hostCountry: 'DE' }), load, 0);
    await cachedFacets(filterSchema.parse({ hostCountry: 'GB' }), load, 0);
    expect(load).toHaveBeenCalledTimes(2);
    clearFacetCache();
    const failing = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(value);
    await expect(
      cachedFacets(filterSchema.parse({}), failing, 0),
    ).rejects.toThrow();
    await cachedFacets(filterSchema.parse({}), failing, 1);
    expect(failing).toHaveBeenCalledTimes(2);
  });
  it('invalidates on a publishing change', async () => {
    const load = vi.fn().mockResolvedValue(value);
    await cachedFacets(filterSchema.parse({}), load, 0);
    clearFacetCache();
    await cachedFacets(filterSchema.parse({}), load, 1);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
