import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    headless: true,
    launchOptions: process.env.PLAYWRIGHT_CHROME_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH }
      : {},
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'pnpm --filter @scholara/web dev',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
      },
  reporter: 'list',
});
