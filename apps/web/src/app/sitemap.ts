import type { MetadataRoute } from 'next';
import { countrySlug, degreeOptions, type SitemapData } from '@scholara/shared';
import { publicApi } from '@/lib/api';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.WEB_URL ?? 'http://localhost:3000').replace(
    /\/$/,
    '',
  );
  const data = await publicApi<SitemapData>('/sitemap-data');
  return [
    { url: base },
    { url: base + '/scholarships' },
    { url: base + '/about' },
    ...(data.africa ? [{ url: base + '/scholarships/africa' }] : []),
    ...data.countries.map((c) => ({
      url: base + '/scholarships/country/' + countrySlug(c),
    })),
    ...data.degrees.flatMap((d) => {
      const option = degreeOptions.find((o) => o.value === d);
      return option
        ? [{ url: base + '/scholarships/degree/' + option.slug }]
        : [];
    }),
    ...data.scholarships.map((s) => ({
      url: base + '/scholarships/' + s.slug,
      lastModified: s.updatedAt,
    })),
  ];
}
