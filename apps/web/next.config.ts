import type { NextConfig } from 'next';
const config: NextConfig = {
  distDir: process.env.SCHOLARA_DIST_DIR ?? '.next',
  transpilePackages: ['@scholara/shared'],
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: process.env.SUPABASE_URL
      ? [
          {
            protocol: 'https',
            hostname: new URL(process.env.SUPABASE_URL).hostname,
            pathname: '/storage/v1/object/public/**',
          },
        ]
      : [],
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${process.env.API_URL ?? 'http://localhost:4000'}/api/v1/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/admin/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};
export default config;
