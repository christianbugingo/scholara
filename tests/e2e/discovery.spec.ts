import { test, expect } from '@playwright/test';
test('combines country, degree, funding, English and open deadline filters with shareable URLs', async ({
  page,
}) => {
  await page.goto('/scholarships');
  await page
    .getByRole('combobox', { name: 'Host country', exact: true })
    .selectOption('germany');
  await page
    .getByRole('combobox', { name: 'Degree level', exact: true })
    .selectOption('masters');
  await page
    .getByRole('combobox', { name: 'Funding type', exact: true })
    .selectOption('fully-funded');
  await page
    .getByRole('combobox', { name: 'IELTS / English proof', exact: true })
    .selectOption('waived');
  await page
    .getByRole('combobox', { name: 'Deadline', exact: true })
    .selectOption('open');
  await page
    .getByRole('checkbox', { name: 'Open to African Students', exact: true })
    .check();
  await page.getByRole('button', { name: 'Find opportunities' }).click();
  await expect(page).toHaveURL(/hostCountry=germany/);
  await expect(page).toHaveURL(/degreeLevel=masters/);
  await expect(page.locator('.scholarship-card')).not.toHaveCount(0);
  for (const card of await page.locator('.scholarship-card').all()) {
    await expect(card).toContainText('Germany');
    await expect(card).toContainText('Fully Funded');
  }
  const toggle = page.getByRole('link', {
    name: 'Open to African Students',
    exact: false,
  });
  await toggle.click();
  await expect(page).toHaveURL(/hostCountry=germany/);
  await expect
    .poll(() => new URL(page.url()).searchParams.has('openToAfricanStudents'))
    .toBe(false);
  await page.reload();
  await expect(
    page.getByRole('combobox', { name: 'Host country', exact: true }),
  ).toHaveValue('germany');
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
    page.getByRole('combobox', { name: 'Degree level', exact: true }),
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
    page.getByRole('heading', { name: 'Hidden / Out-of-Pocket Costs' }),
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
  expect(data['@type']).toBe('EducationalOccupationalProgram');
  expect(data.url).toContain('/scholarships/');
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
