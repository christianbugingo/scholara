import type { MetadataRoute } from 'next';
import { countrySlug, degreeOptions } from '@scholara/shared';
import { publicApi } from '@/lib/api';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.WEB_URL ?? 'http://localhost:3000';
  let items: {
    slug: string;
    updatedAt: string;
    hostCountry: string;
    degreeLevels: string[];
  }[] = [];
  try {
    items = await publicApi('/sitemap-data');
  } catch {
    /* The sitemap remains available while the API wakes. */
  }
  return [
    { url: base },
    { url: base + '/scholarships' },
    ...Array.from(new Set(items.map((s) => s.hostCountry))).map((c) => ({
      url: base + '/scholarships/country/' + countrySlug(c),
    })),
    ...Array.from(new Set(items.flatMap((s) => s.degreeLevels))).flatMap(
      (d) => {
        const degree = degreeOptions.find((o) => o.value === d);
        return degree
          ? [{ url: base + '/scholarships/degree/' + degree.slug }]
          : [];
      },
    ),
    ...items
      .filter((s) => !s.slug.startsWith('sample-'))
      .map((s) => ({
        url: `${base}/scholarships/${s.slug}`,
        lastModified: s.updatedAt,
      })),
  ];
}
