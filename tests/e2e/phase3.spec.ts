import { test, expect, type Page } from '@playwright/test';
async function login(page: Page) {
  test.skip(
    !process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD,
    'Synthetic local admin required',
  );
  await page.goto('/admin/login');
  await page
    .getByLabel('Email', { exact: true })
    .fill(process.env.E2E_ADMIN_EMAIL!);
  await page
    .getByLabel('Password', { exact: true })
    .fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin$/);
}
test('Magic Paste autofills an unsaved draft and preserves unknowns for review', async ({
  page,
}) => {
  await login(page);
  await page.goto('/admin/scholarships/new');
  await page.route('**/api/v1/admin/ai/magic-paste', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        draft: {
          title: 'Sample Magic Paste Award (FAKE DEMO)',
          slug: 'sample-magic-paste-demo',
          providerName: 'Sample Test University',
          providerType: 'UNIVERSITY',
          hostCountry: 'DE',
          hostRegion: 'EUROPE',
          degreeLevels: ['MASTER'],
          summary: 'This is a fictional extracted draft for testing only.',
          description:
            'Fictional browser fixture. This is not a real scholarship.',
          englishRequirement: 'NOT_SPECIFIED',
          source: 'AI_MAGIC_PASTE',
          sourceUrl: 'https://example.com/fake-source',
          aiConfidence: 0.95,
          intakeYear: 2027,
          status: 'DRAFT',
          isSample: false,
          bannerImageUrl: null,
        },
        warnings: [],
        missing: ['fundingType', 'deadline', 'minGpa'],
        confidence: 0.95,
      }),
    }),
  );
  await page
    .getByLabel('Page URL', { exact: true })
    .fill('https://example.com/fake-source');
  await page
    .getByRole('button', { name: 'Extract and replace editor', exact: true })
    .click();
  await expect(
    page.getByLabel('Scholarship title', { exact: true }),
  ).toHaveValue('Sample Magic Paste Award (FAKE DEMO)');
  await expect(
    page.getByRole('combobox', { name: 'Host country', exact: true }),
  ).toHaveValue('Germany');
  await expect(
    page.getByRole('combobox', { name: 'Funding type', exact: true }),
  ).toHaveValue('');
  await expect(page.getByLabel('Minimum GPA', { exact: true })).toHaveValue('');
  await expect(
    page.getByLabel('Intake year (blank if unknown)', { exact: true }),
  ).toHaveValue('2027');
  await expect(
    page.getByRole('combobox', { name: 'Source', exact: true }),
  ).toHaveValue('AI_MAGIC_PASTE');
  await expect(
    page.getByRole('status').filter({ hasText: 'Draft ready for review' }),
  ).toBeVisible();
  expect(
    (
      await page.request.get('/api/v1/scholarships/sample-magic-paste-demo')
    ).status(),
  ).toBe(404);
});
test('administrator can manage disabled ingestion sources without fetching them', async ({
  page,
}) => {
  await login(page);
  await page.goto('/admin/ingestion');
  const add = page
    .getByRole('heading', { name: 'Add ingestion source' })
    .locator('..');
  const name = 'Sample browser source ' + Date.now();
  await add.getByLabel('Source name', { exact: true }).fill(name);
  await add
    .getByLabel('Source URL', { exact: true })
    .fill('https://example.com/test-feed-' + Date.now());
  await add.getByRole('button', { name: 'Add source', exact: true }).click();
  const saved = page
    .locator('form')
    .filter({ has: page.locator('input[value="' + name + '"]') });
  await expect(saved.getByLabel('Enabled', { exact: true })).not.toBeChecked();
  await saved.getByLabel('Source name', { exact: true }).fill(name + ' edited');
  await saved.getByRole('button', { name: 'Save source' }).click();
  await expect(
    page.locator('input[value="' + name + ' edited"]'),
  ).toBeVisible();
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete source' }).click();
  await expect(page.locator('input[value="' + name + ' edited"]')).toHaveCount(
    0,
  );
});
