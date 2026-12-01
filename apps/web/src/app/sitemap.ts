import type { MetadataRoute } from 'next';
import { publicApi } from '@/lib/api';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.WEB_URL ?? 'http://localhost:3000';
  let items: { slug: string; updatedAt: string }[] = [];
  try {
    items = await publicApi('/sitemap-data');
  } catch {
    /* The sitemap remains available while the API wakes. */
  }
  return [
    { url: base },
    ...items
      .filter((s) => !s.slug.startsWith('sample-'))
      .map((s) => ({
        url: `${base}/scholarships/${s.slug}`,
        lastModified: s.updatedAt,
      })),
  ];
}
