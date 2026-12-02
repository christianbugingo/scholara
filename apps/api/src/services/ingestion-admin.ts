import type { IngestionSourceInput } from '@scholara/shared';
import { ingestionRepository as repo } from '../repositories/ingestion';
import { publicUrl } from './safe-fetch';
import { normalizeSource } from '../utils/dedupe';
export const ingestionAdminService = {
  sources: repo.sources,
  runs: repo.runs,
  remove: repo.removeSource,
  save(input: IngestionSourceInput, id?: string) {
    const data = { ...input, url: normalizeSource(publicUrl(input.url).href) };
    return id ? repo.updateSource(id, data) : repo.createSource(data);
  },
};
