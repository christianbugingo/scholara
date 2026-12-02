import http from 'node:http';
import https from 'node:https';
import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
import { AppError } from '../errors';
import { config } from '../config';
export function publicAddress(address: string) {
  try {
    return ipaddr.process(address).range() === 'unicast';
  } catch {
    return false;
  }
}
export function publicUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(400, 'Invalid source URL');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !['80', '443'].includes(url.port)) ||
    ['localhost', 'metadata.google.internal'].includes(host) ||
    /\.(local|localhost|internal|test|invalid)$/.test(host) ||
    (!host.includes('.') && !host.includes(':')) ||
    (ipaddr.isValid(host) && !publicAddress(host))
  )
    throw new AppError(
      400,
      'Only public HTTP(S) URLs on standard ports are allowed',
    );
  url.hash = '';
  return url;
}
export type FetchResult = {
  url: string;
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
};
export async function safeFetch(
  value: string,
  options: {
    method?: 'HEAD' | 'GET';
    signal?: AbortSignal;
    maxBytes?: number;
    redirects?: boolean;
  } = {},
): Promise<FetchResult> {
  const signal = AbortSignal.any([
    AbortSignal.timeout(12000),
    ...(options.signal ? [options.signal] : []),
  ]);
  let url = publicUrl(value);
  for (let hop = 0; hop < 5; hop++) {
    signal.throwIfAborted();
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = await Promise.race([
      lookup(host, { all: true }),
      new Promise<never>((_, reject) => {
        signal.addEventListener(
          'abort',
          () => reject(new AppError(504, 'Source request timed out')),
          { once: true },
        );
      }),
    ]);
    if (!addresses.length || addresses.some((a) => !publicAddress(a.address)))
      throw new AppError(400, 'Source resolves to a non-public address');
    const pinned = addresses[0];
    const result = await new Promise<FetchResult>((resolve, reject) => {
      const request = (url.protocol === 'https:' ? https : http).request(
        url,
        {
          method: options.method ?? 'GET',
          agent: false,
          family: pinned.family,
          signal,
          // Pin the validated address at connection time, preserving TLS hostname checks.
          lookup: (_hostname, _options, callback) =>
            callback(null, pinned.address, pinned.family),
          headers: {
            'User-Agent': config.CRAWLER_USER_AGENT,
            'Accept-Encoding': 'identity',
            Accept:
              'text/html,application/rss+xml,application/atom+xml,text/plain,application/xml;q=0.9',
          },
        },
        (response) => {
          const status = response.statusCode ?? 502;
          if (
            options.method === 'HEAD' ||
            [301, 302, 303, 307, 308].includes(status)
          ) {
            response.destroy();
            resolve({
              url: url.href,
              status,
              headers: response.headers,
              body: '',
            });
            return;
          }
          const chunks: Buffer[] = [];
          let bytes = 0;
          if (
            response.headers['content-encoding'] &&
            response.headers['content-encoding'] !== 'identity'
          ) {
            response.destroy();
            reject(new AppError(422, 'Unsupported source encoding'));
            return;
          }
          response.on('data', (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes > (options.maxBytes ?? 2_000_000)) {
              response.destroy(new AppError(413, 'Source page is too large'));
              return;
            }
            chunks.push(chunk);
          });
          response.on('error', reject);
          response.on('end', () =>
            resolve({
              url: url.href,
              status,
              headers: response.headers,
              body: Buffer.concat(chunks).toString('utf8'),
            }),
          );
        },
      );
      request.on('error', () =>
        reject(new AppError(502, 'Unable to fetch public source')),
      );
      request.end();
    });
    if (
      options.redirects === false ||
      ![301, 302, 303, 307, 308].includes(result.status)
    )
      return result;
    const location = result.headers.location;
    if (!location) throw new AppError(422, 'Source redirect has no location');
    const next = publicUrl(new URL(location, url).href);
    if (url.protocol === 'https:' && next.protocol !== 'https:')
      throw new AppError(422, 'Insecure source redirect rejected');
    url = next;
  }
  throw new AppError(422, 'Too many source redirects');
}
