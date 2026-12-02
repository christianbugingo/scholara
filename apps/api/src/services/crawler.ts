import robotsParser from 'robots-parser';
import { load } from 'cheerio';
import { setTimeout as pause } from 'node:timers/promises';
import { safeFetch, publicUrl, type FetchResult } from './safe-fetch';
import { AppError } from '../errors';
import { config } from '../config';
const bodies = new Map<string, { until: number; result: FetchResult }>();
const policies = new Map<
  string,
  { until: number; policy: ReturnType<typeof robotsParser> }
>();
const slots = new Map<string, number>();
function bound<T>(map: Map<string, T>, max = 100) {
  if (map.size >= max) map.delete(map.keys().next().value!);
}
async function paced(
  url: string,
  signal?: AbortSignal,
  delay = 1000,
  method: 'HEAD' | 'GET' = 'GET',
  redirects = false,
  maxBytes = 2_000_000,
) {
  const origin = publicUrl(url).origin;
  const now = Date.now();
  const slot = Math.max(now, slots.get(origin) ?? 0);
  bound(slots);
  slots.set(origin, slot + delay);
  if (slot > now) await pause(slot - now, undefined, { signal });
  return safeFetch(url, { signal, method, redirects, maxBytes });
}
export async function crawl(
  url: string,
  signal?: AbortSignal,
  hop = 0,
): Promise<FetchResult> {
  if (hop >= 5) throw new AppError(422, 'Too many source redirects');
  const target = publicUrl(url);
  const origin = target.origin;
  let entry = policies.get(origin);
  if (!entry || entry.until < Date.now()) {
    const robotsUrl = new URL('/robots.txt', origin).href;
    const result = await paced(robotsUrl, signal, 1000, 'GET', true, 128000);
    if (
      result.status !== 404 &&
      result.status !== 410 &&
      (result.status < 200 || result.status >= 300)
    )
      throw new AppError(
        422,
        'Source robots policy unavailable or access denied',
      );
    entry = {
      until: Date.now() + 600000,
      policy: robotsParser(robotsUrl, result.status < 300 ? result.body : ''),
    };
    bound(policies);
    policies.set(origin, entry);
  }
  if (entry.policy.isAllowed(target.href, config.CRAWLER_USER_AGENT) === false)
    throw new AppError(422, 'Source disallows this crawler');
  const delay = Math.max(
    1000,
    (entry.policy.getCrawlDelay(config.CRAWLER_USER_AGENT) ?? 1) * 1000,
  );
  if (delay > 30000)
    throw new AppError(422, 'Source crawl delay exceeds this job budget');
  const cached = bodies.get(target.href);
  if (cached && cached.until > Date.now()) return cached.result;
  // No automatic redirect traversal: each destination must have its own robots check.
  const result = await paced(target.href, signal, delay);
  if ([301, 302, 303, 307, 308].includes(result.status)) {
    if (!result.headers.location)
      throw new AppError(422, 'Invalid source redirect');
    const next = publicUrl(new URL(result.headers.location, target).href);
    if (target.protocol === 'https:' && next.protocol !== 'https:')
      throw new AppError(422, 'Insecure source redirect rejected');
    return crawl(next.href, signal, hop + 1);
  }
  if (result.status < 200 || result.status >= 300)
    throw new AppError(422, 'Source did not return a successful page');
  bound(bodies, 16);
  bodies.set(target.href, { until: Date.now() + 300000, result });
  return result;
}
export function cleanPage(html: string, url: string) {
  const $ = load(html);
  $('script,style,noscript,iframe,nav,footer,header,form').remove();
  const root = $('main,article').first().length
    ? $('main,article').first()
    : $('body');
  const title = $('title').text().trim();
  const links: string[] = [];
  root.find('a[href]').each((_, el) => {
    try {
      const u = publicUrl(new URL($(el).attr('href')!, url).href);
      if (links.length < 80) links.push($(el).text().trim() + ': ' + u.href);
    } catch {
      /* Ignore non-public/non-HTTP references. */
    }
  });
  root.find('p,li,h1,h2,h3,br,div,tr').each((_, el) => {
    $(el).append('\n');
  });
  return (title + '\n' + root.text() + '\nSource links:\n' + links.join('\n'))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 60000);
}
export function scraperLinks(html: string, url: string) {
  const $ = load(html);
  const links = new Set<string>();
  $('a[href]').each((_, el) => {
    try {
      const u = publicUrl(new URL($(el).attr('href')!, url).href);
      if (
        u.origin === new URL(url).origin &&
        /scholarship|fellowship|funding|award/i.test(
          $(el).text() + ' ' + u.pathname,
        ) &&
        !/\.(pdf|jpg|png|zip)$/i.test(u.pathname)
      )
        links.add(u.href);
    } catch {
      /* Skip unsuitable references. */
    }
  });
  return [...links].slice(0, 50);
}
