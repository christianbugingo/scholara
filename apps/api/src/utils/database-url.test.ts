import { describe, it, expect } from 'vitest';
import { normalizeDatabaseUrl } from './database-url';
const base =
  'postgresql://postgres.example:encoded%40password@aws-1-region.pooler.supabase.com:6543/postgres';
describe('Supabase transaction pooling', () => {
  it('adds required prepared-statement compatibility and a bounded connection pool', () => {
    const url = new URL(normalizeDatabaseUrl(base));
    expect(url.searchParams.get('pgbouncer')).toBe('true');
    expect(url.searchParams.get('connection_limit')).toBe('5');
    expect(url.password).toBe('encoded%40password');
    expect(url.pathname).toBe('/postgres');
  });
  it('preserves connection limits and unrelated settings', () => {
    const url = new URL(
      normalizeDatabaseUrl(
        base + '?connection_limit=2&sslmode=require&pgbouncer=false',
      ),
    );
    expect(url.searchParams.get('connection_limit')).toBe('2');
    expect(url.searchParams.get('sslmode')).toBe('require');
    expect(url.searchParams.get('pgbouncer')).toBe('true');
  });
  it('is idempotent', () => {
    const normalized = normalizeDatabaseUrl(base);
    expect(normalizeDatabaseUrl(normalized)).toBe(normalized);
  });
  it.each([
    'postgresql://user:password@localhost:5432/scholara',
    'postgresql://user:password@aws-1-region.pooler.supabase.com:5432/postgres',
    'postgresql://user:password@db.example.supabase.co:5432/postgres',
    'postgresql://user:password@other-provider.example:6543/postgres',
  ])(
    'does not alter direct, session, local or other-provider connections',
    (value) => {
      expect(normalizeDatabaseUrl(value)).toBe(value);
    },
  );
  it('never exposes invalid input credentials in validation errors', () => {
    expect(() => normalizeDatabaseUrl('not-a-url-private-password')).toThrow(
      'DATABASE_URL must be a valid PostgreSQL connection URL',
    );
  });
});
