import { test, expect } from '@playwright/test';
test('combines country, degree, funding, English and open deadline filters with shareable URLs', async ({
  page,
}) => {
  await page.goto('/scholarships');
  await page.locator('.country-filter > summary').click();
  await page.getByRole('checkbox', { name: /^Germany/ }).check();
  await page
    .getByRole('group', { name: 'Degree level', exact: true })
    .getByRole('checkbox', { name: "Master's", exact: true })
    .check();
  await page
    .getByRole('group', { name: 'Funding type', exact: true })
    .getByRole('checkbox', { name: 'Fully funded', exact: true })
    .check();
  await page
    .getByRole('combobox', { name: 'IELTS / TOEFL', exact: true })
    .selectOption('waived');
  await page
    .getByRole('checkbox', { name: 'Open to African students', exact: true })
    .check();
  await page
    .getByRole('button', { name: 'Apply filters', exact: true })
    .click();
  await expect(page).toHaveURL(/hostCountry=germany/);
  await expect(page).toHaveURL(/degreeLevel=masters/);
  await expect(page.locator('.scholarship-card')).not.toHaveCount(0);
  for (const card of await page.locator('.scholarship-card').all()) {
    await expect(card).toContainText('Germany');
    await expect(card).toContainText('Fully Funded');
  }
  const toggle = page.getByRole('link', {
    name: /^Open to African students —/,
  });
  await toggle.click();
  await expect(page).toHaveURL(/hostCountry=germany/);
  await expect
    .poll(() => new URL(page.url()).searchParams.has('openToAfricanStudents'))
    .toBe(false);
  await page.reload();
  await page.locator('.country-filter > summary').click();
  await expect(page.getByRole('checkbox', { name: /^Germany/ })).toBeChecked();
});
test('country and degree landing pages have readable names and canonical metadata', async ({
  page,
}) => {
  await page.goto('/scholarships/country/united-kingdom');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Scholarships in United Kingdom',
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/scholarships\/country\/united-kingdom$/,
  );
  await page.goto('/scholarships/degree/masters');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    "Master's scholarships",
  );
  await expect(
    page
      .getByRole('group', { name: 'Degree level', exact: true })
      .getByRole('checkbox', { name: "Master's", exact: true }),
  ).toBeDisabled();
  await page.goto('/scholarships/country/GB');
  await expect(page).toHaveURL(/\/country\/united-kingdom$/);
});
test('detail includes safe Markdown, costs, social metadata and JSON-LD', async ({
  page,
}) => {
  await page.goto('/scholarships/sample-university-masters-award-1');
  await expect(
    page.getByRole('heading', { name: 'Financial Transparency Breakdown' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'What you pay out-of-pocket' }),
  ).toBeVisible();
  await expect(page.locator('.prose h3')).toHaveText('Fake sample scholarship');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    /Sample/,
  );
  const data = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ??
      '{}',
  );
  expect(data['@graph'][0]['@type']).toBe('EducationalOccupationalProgram');
  expect(data['@graph'][0].url).toContain('/scholarships/');
  expect(data['@graph'][1]['@type']).toBe('BreadcrumbList');
  await expect(
    page.getByRole('heading', { name: 'What is covered', exact: true }),
  ).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute(
    'content',
    /noindex/,
  );
  await expect(
    page.getByText('Verified Official Link', { exact: false }),
  ).toHaveCount(0);
});
test('invalid filters show feedback instead of a service error', async ({
  page,
}) => {
  await page.goto('/scholarships?hostCountry=not-a-country');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Some filters were invalid' }),
  ).toBeVisible();
});
test('mobile discovery fits without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/scholarships');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('expired awards return HTTP 410 and are absent from open results', async ({
  page,
  request,
}) => {
  test.skip(
    process.env.E2E_DISCOVERY_FIXTURES !== 'true',
    'Run local-only discovery fixture setup first.',
  );
  const response = await page.goto('/scholarships/sample-phase2-expired');
  expect(response?.status()).toBe(410);
  await expect(
    page.getByRole('heading', { name: 'This scholarship has closed.' }),
  ).toBeVisible();
  const data = await (
    await request.get('/api/v1/scholarships?q=expired&deadlineWindow=open')
  ).json();
  expect(
    data.items.some(
      (s: { slug: string }) => s.slug === 'sample-phase2-expired',
    ),
  ).toBe(false);
});
test('Fellowship and closing-soon filters work for Türkiye', async ({
  page,
}) => {
  test.skip(
    process.env.E2E_DISCOVERY_FIXTURES !== 'true',
    'Run local-only discovery fixture setup first.',
  );
  await page.goto(
    '/scholarships?hostCountry=turkiye&degreeLevel=fellowship&deadlineWindow=closing-soon',
  );
  await expect(page.locator('.scholarship-card')).toHaveCount(1);
  await expect(page.locator('.scholarship-card')).toContainText('Türkiye');
  await page.goto('/scholarships/country/turkiye');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Scholarships in Türkiye',
  );
});

test('sitemap excludes samples and admin pages, and empty landing pages return 404', async ({
  page,
  request,
}) => {
  const xml = await request.get('/sitemap.xml');
  expect(xml.status()).toBe(200);
  expect(await xml.text()).not.toContain('sample-');
  expect(await xml.text()).not.toContain('/admin');
  const response = await page.goto('/scholarships/country/antarctica');
  expect(response?.status()).toBe(404);
});
test('recently closed scholarship retains its detail page during the grace period', async ({
  page,
}) => {
  test.skip(
    process.env.E2E_DISCOVERY_FIXTURES !== 'true',
    'Local fixtures required',
  );
  const response = await page.goto('/scholarships/sample-phase2-closed');
  expect(response?.status()).toBe(200);
  await expect(
    page.getByText('Applications closed', { exact: false }).first(),
  ).toBeVisible();
  await expect(
    page.getByText('Link not yet verified', { exact: false }),
  ).toBeVisible();
});
test('mobile filters can be collapsed and reopened with a keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/scholarships');
  const summary = page.locator('.filter-drawer > summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('combobox', { name: 'Your nationality' }),
  ).not.toBeVisible();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('combobox', { name: 'Your nationality' }),
  ).toBeVisible();
});
test('multi-valued query filters survive server rendering and reload', async ({
  page,
}) => {
  await page.goto(
    '/?degreeLevel=masters&degreeLevel=fellowship&hostCountry=germany&hostCountry=turkiye',
  );
  await expect(
    page
      .getByRole('group', { name: 'Degree level', exact: true })
      .getByRole('checkbox', { name: "Master's", exact: true }),
  ).toBeChecked();
  await expect(
    page
      .getByRole('group', { name: 'Degree level', exact: true })
      .getByRole('checkbox', { name: 'Fellowship', exact: true }),
  ).toBeChecked();
  await page
    .getByRole('link', { name: /Open to African students/ })
    .last()
    .click();
  expect(new URL(page.url()).searchParams.getAll('hostCountry')).toEqual([
    'germany',
    'turkiye',
  ]);
  await page.reload();
  await expect(page.locator('.scholarship-card')).not.toHaveCount(0);
});

test('search uses a working GET form without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    (process.env.BASE_URL ?? 'http://localhost:3000') + '/scholarships',
  );
  await page
    .getByRole('searchbox', { name: 'Search scholarships', exact: true })
    .fill('Sample University');
  await page.getByRole('button', { name: 'Search ↗', exact: true }).click();
  await expect(page).toHaveURL(/q=Sample\+University/);
  await expect(page.locator('.scholarship-card')).not.toHaveCount(0);
  await context.close();
});
