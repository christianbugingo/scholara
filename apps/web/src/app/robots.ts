import type { MetadataRoute } from 'next';
import type { SitemapData } from '@scholara/shared';
import { publicApi } from '@/lib/api';
export const dynamic = 'force-dynamic';
export default async function robots(): Promise<MetadataRoute.Robots> {
  let disallow = ['/admin', '/api/'];
  try {
    disallow = (await publicApi<SitemapData>('/sitemap-data')).robots.disallow;
  } catch {
    /* Protected routes stay excluded even if the API is waking. */
  }
  return {
    rules: { userAgent: '*', allow: '/', disallow },
    sitemap: `${process.env.WEB_URL ?? 'http://localhost:3000'}/sitemap.xml`,
  };
}
