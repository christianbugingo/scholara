import { describe, it, expect, vi } from 'vitest';
vi.mock('./safe-fetch', async () => {
  const actual =
    await vi.importActual<typeof import('./safe-fetch')>('./safe-fetch');
  return { ...actual, safeFetch: vi.fn() };
});
vi.mock('node:timers/promises', () => ({
  setTimeout: vi.fn().mockResolvedValue(undefined),
}));
import { safeFetch } from './safe-fetch';
import { crawl, cleanPage, scraperLinks } from './crawler';
const result = (url: string, body: string, status = 200) => ({
  url,
  status,
  body,
  headers: {},
});
describe('polite source fetching and cleaning', () => {
  it('honors robots denial before requesting the article', async () => {
    vi.mocked(safeFetch)
      .mockReset()
      .mockResolvedValue(
        result(
          'https://denied.example/robots.txt',
          'User-agent: *\nDisallow: /private',
        ),
      );
    await expect(crawl('https://denied.example/private')).rejects.toThrow(
      /disallows/,
    );
    expect(safeFetch).toHaveBeenCalledOnce();
  });
  it('checks robots before a redirected destination is fetched', async () => {
    vi.mocked(safeFetch)
      .mockReset()
      .mockResolvedValueOnce(
        result('https://first.example/robots.txt', 'User-agent: *\nAllow: /'),
      )
      .mockResolvedValueOnce({
        ...result('https://first.example/award', '', 302),
        headers: { location: 'https://next.example/private' },
      })
      .mockResolvedValueOnce(
        result(
          'https://next.example/robots.txt',
          'User-agent: *\nDisallow: /private',
        ),
      );
    await expect(crawl('https://first.example/award')).rejects.toThrow(
      /disallows/,
    );
    expect(safeFetch).toHaveBeenCalledTimes(3);
  });
  it('caches fetched pages and removes scripts/navigation while preserving source links', async () => {
    vi.mocked(safeFetch)
      .mockReset()
      .mockResolvedValueOnce(
        result('https://cached.example/robots.txt', '', 404),
      )
      .mockResolvedValueOnce(
        result('https://cached.example/award', '<main>Scholarship</main>'),
      );
    await crawl('https://cached.example/award');
    await crawl('https://cached.example/award');
    expect(safeFetch).toHaveBeenCalledTimes(2);
    const cleaned = cleanPage(
      '<nav>Ignore navigation</nav><script>malicious()</script><main><p>Actual award</p><a href="/apply">Apply</a></main>',
      'https://cached.example/award',
    );
    expect(cleaned).not.toContain('malicious');
    expect(cleaned).not.toContain('Ignore navigation');
    expect(cleaned).toContain('https://cached.example/apply');
  });
  it('targets same-origin scholarship links only', () => {
    expect(
      scraperLinks(
        '<a href="/scholarships/one">Award</a><a href="https://external.example/award">Award</a><a href="/contact">Contact</a>',
        'https://list.example/',
      ),
    ).toEqual(['https://list.example/scholarships/one']);
  });
});
