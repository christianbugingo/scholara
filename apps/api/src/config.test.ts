import { afterEach, describe, it, expect, vi } from 'vitest';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});
describe('Supabase URL configuration', () => {
  it('normalizes a pasted Data API endpoint to the project origin', async () => {
    vi.resetModules();
    vi.stubEnv('SUPABASE_URL', 'https://example-project.supabase.co/rest/v1/');
    const { config } = await import('./config');
    expect(config.SUPABASE_URL).toBe('https://example-project.supabase.co');
  });
});
