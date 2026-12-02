import { publishingRepository as repo } from '../repositories/publishing';
import { revalidate } from './revalidate';
import { AppError } from '../errors';
import { cachedFacets } from './facet-cache';
import type { ScholarshipFilters } from '@scholara/shared';
export const publishingService = {
  sitemap: repo.sitemap,
  facets: (filters: ScholarshipFilters) =>
    cachedFacets(filters, () => repo.facets(filters)),
  pending: repo.pending,
  analytics: repo.analytics,
  async moderate(ids: string[], approve: boolean, single = false) {
    const result = await repo.moderate(ids, approve);
    if (single && !result.count)
      throw new AppError(409, 'Item is no longer pending review');
    await revalidate();
    return result;
  },
  async settings() {
    return { autoPublish: (await repo.setting())?.value === true };
  },
  async saveSettings(autoPublish: boolean) {
    await repo.saveSetting(autoPublish);
    return { autoPublish };
  },
};
