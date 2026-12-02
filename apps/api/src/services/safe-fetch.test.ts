import { describe, it, expect, vi, beforeEach } from 'vitest';
import https from 'node:https';
import { EventEmitter } from 'node:events';
vi.mock('node:dns/promises', () => ({ lookup: vi.fn() }));
import { lookup } from 'node:dns/promises';
import { safeFetch, publicUrl, publicAddress } from './safe-fetch';
beforeEach(() => {
  vi.restoreAllMocks();
  vi.mocked(lookup).mockResolvedValue([
    { address: '93.184.216.34', family: 4 },
  ]);
});
describe('public URL fetch guard', () => {
  it.each([
    'http://127.0.0.1',
    'http://2130706433',
    'http://169.254.169.254/latest',
    'http://10.0.0.1',
    'http://[::1]',
    'http://[::ffff:127.0.0.1]',
    'file:///etc/passwd',
    'https://user:pass@example.com',
    'https://example.com:444',
    'http://metadata.google.internal',
    'http://host.local',
  ])('blocks unsafe URL %s', (url) => expect(() => publicUrl(url)).toThrow());
  it.each([
    '192.168.1.1',
    '100.64.0.1',
    '198.18.0.1',
    '0.0.0.0',
    '224.0.0.1',
    'fc00::1',
    'fe80::1',
    '2001:db8::1',
  ])('rejects non-public address %s', (ip) =>
    expect(publicAddress(ip)).toBe(false),
  );
  it('rejects a hostname if any DNS result is private', async () => {
    vi.mocked(lookup).mockResolvedValue([
      { address: '93.184.216.34', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ]);
    await expect(safeFetch('https://source.example')).rejects.toThrow(
      /non-public/,
    );
  });
  it('pins the validated DNS result and blocks a private redirect destination', async () => {
    const request = vi
      .spyOn(https, 'request')
      .mockImplementation((_url, options, callback) => {
        const opt = options as https.RequestOptions;
        const receive = callback as (res: unknown) => void;
        expect(opt.agent).toBe(false);
        expect(opt.family).toBe(4);
        expect(opt.lookup).toBeTypeOf('function');
        const req = new EventEmitter();
        Object.assign(req, {
          end: () =>
            queueMicrotask(() => {
              const response = new EventEmitter();
              Object.assign(response, {
                statusCode: 302,
                headers: { location: 'http://127.0.0.1/secret' },
                destroy: () => {},
              });
              receive(response);
            }),
        });
        return req as unknown as ReturnType<typeof https.request>;
      });
    await expect(safeFetch('https://source.example')).rejects.toThrow(/public/);
    expect(request).toHaveBeenCalledOnce();
  });
});
