import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from '@playwright/test';
const root = new URL('../', import.meta.url).pathname;
const require = createRequire(root + 'apps/api/package.json');
const { parse } = require('dotenv');
const children = [];
let browser;
const dist = '.next-size';
const tsPath = root + 'apps/web/tsconfig.json',
  envPath = root + 'apps/web/next-env.d.ts';
const beforeTs = await readFile(tsPath, 'utf8');
const beforeEnv = await readFile(envPath, 'utf8');
async function port() {
  const server = createServer();
  await new Promise((resolve, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', resolve),
  );
  const number = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return number;
}
function child(command, args, options = {}) {
  const result = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    ...options,
  });
  children.push(result);
  return result;
}
function run(command, args, env) {
  const result = child(command, args, { env });
  return new Promise((resolve, reject) => {
    result.once('error', reject);
    result.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(command + ' failed (' + code + ')')),
    );
  });
}
async function ready(url, process) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (process.exitCode !== null)
      throw new Error('Verification server exited before it was ready');
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (r.ok) return;
    } catch {
      /* Optional browser discovery or server startup may not be ready yet. */
    }
    await pause(500);
  }
  throw new Error('Verification server readiness timed out');
}
try {
  const apiPort = await port(),
    webPort = await port();
  const api = 'http://127.0.0.1:' + apiPort,
    web = 'http://127.0.0.1:' + webPort;
  const apiFile = parse(
    await readFile(root + 'apps/api/.env', 'utf8').catch(() => ''),
  );
  const buildEnv = {
    ...process.env,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    SCHOLARA_DIST_DIR: dist,
    API_URL: api,
    WEB_URL: web,
  };
  await run('pnpm', ['--filter', '@scholara/shared', 'build'], buildEnv);
  await run('pnpm', ['--filter', '@scholara/api', 'build'], buildEnv);
  const apiProcess = child(
    'node',
    ['-e', `require('./dist/app').createApp().listen(${apiPort},'127.0.0.1')`],
    {
      cwd: root + 'apps/api',
      env: {
        ...apiFile,
        ...process.env,
        NODE_ENV: 'development',
        PORT: String(apiPort),
        WEB_URL: web,
        CORS_ORIGINS: web,
      },
    },
  );
  await ready(api + '/health', apiProcess);
  await run('pnpm', ['--filter', '@scholara/web', 'build'], buildEnv);
  const webProcess = child(
    'node',
    [
      root + 'apps/web/node_modules/next/dist/bin/next',
      'start',
      '--hostname',
      '127.0.0.1',
      '--port',
      String(webPort),
    ],
    { cwd: root + 'apps/web', env: buildEnv },
  );
  await ready(web, webProcess);
  const listing = await fetch(api + '/api/v1/scholarships?limit=1');
  if (!listing.ok)
    throw new Error(
      'Size check requires a reachable migrated database. Apply pnpm db:deploy first.',
    );
  const records = await listing.json();
  const slug = process.env.CHECK_SIZE_DETAIL_SLUG ?? records.items?.[0]?.slug;
  if (!slug)
    throw new Error(
      'No published detail page is available. Seed an isolated local database or set CHECK_SIZE_DETAIL_SLUG.',
    );
  let executablePath =
    process.env.PLAYWRIGHT_CHROME_PATH ?? process.env.CHECK_SIZE_BROWSER_PATH;
  if (!executablePath) {
    const chrome =
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    try {
      await access(chrome);
      executablePath = chrome;
    } catch {
      /* Optional browser discovery or server startup may not be ready yet. */
    }
  }
  browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  const report = [];
  for (const path of ['/', '/scholarships/' + encodeURIComponent(slug)]) {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
    });
    await context.route('**/api/v1/scholarships/*/events', (route) =>
      route.abort(),
    );
    const page = await context.newPage();
    const response = await page.goto(web + path, { waitUntil: 'networkidle' });
    if (!response?.ok())
      throw new Error('Expected a rendered scholarship page: ' + path);
    if (path !== '/' && (await page.locator('main.detail').count()) !== 1)
      throw new Error('Detail page did not render');
    const sizes = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0];
      const resources = performance.getEntriesByType('resource');
      const html = navigation.transferSize;
      const js = resources
        .filter((e) => /\.js(?:[?]|$)/.test(e.name))
        .reduce((n, e) => n + e.transferSize, 0);
      const other = resources
        .filter((e) => !/\.js(?:[?]|$)/.test(e.name))
        .reduce((n, e) => n + e.transferSize, 0);
      return { html, js, other, total: html + js + other };
    });
    report.push({
      page: path,
      ...sizes,
      budget: 500000,
      passed: sizes.total <= 500000,
    });
    console.log(
      `SIZE ${path}: HTML ${sizes.html} B; first-load JS ${sizes.js} B; other ${sizes.other} B; total ${sizes.total} / 500000 B`,
    );
    await context.close();
  }
  await mkdir(root + 'artifacts', { recursive: true });
  await writeFile(
    root + 'artifacts/size-report.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  if (report.some((r) => !r.passed))
    throw new Error('First-load transfer budget exceeded');
  console.log('PASS: both pages are below 500 KB total cold transfer.');
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'Size verification failed',
  );
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  for (const process of children.reverse())
    if (process.exitCode === null) process.kill('SIGTERM');
  await writeFile(tsPath, beforeTs);
  const env = await readFile(envPath, 'utf8');
  if (env.includes(dist)) await writeFile(envPath, beforeEnv);
}
