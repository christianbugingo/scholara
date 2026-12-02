import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: [
      'apps/api/src/**/*.test.ts',
      'packages/shared/src/**/*.test.ts',
      'apps/web/src/lib/**/*.test.ts',
    ],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/scholara',
      DIRECT_URL: 'postgresql://postgres:postgres@localhost:5432/scholara',
      ADMIN_JWT_SECRET: 'test-only-admin-secret-at-least-32-characters',
      CRON_SECRET: 'test-only-cron-secret-at-least-32-characters',
      REVALIDATE_SECRET: 'test-only-revalidate-secret-at-least-32-characters',
      WEB_URL: 'http://localhost:3000',
      CORS_ORIGINS: 'http://localhost:3000',
      TRUST_PROXY_HOPS: '0',
    },
  },
});
