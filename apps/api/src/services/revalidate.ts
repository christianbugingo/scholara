import { clearFacetCache } from './facet-cache';
import { config } from '../config';
import { logger } from '../logger';
export async function revalidate() {
  clearFacetCache();
  try {
    const r = await fetch(new URL('/api/revalidate', config.WEB_URL), {
      method: 'POST',
      headers: { 'X-Revalidate-Secret': config.REVALIDATE_SECRET },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error('Revalidation rejected');
    return true;
  } catch {
    logger.warn(
      'Web cache revalidation failed; ISR will refresh within 60 seconds',
    );
    return false;
  }
}
