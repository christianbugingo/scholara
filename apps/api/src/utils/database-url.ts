/** Prisma 6 requires prepared statements disabled for Supavisor transaction pooling. */
export function normalizeDatabaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error();
  } catch {
    // Do not include the input: a database URL contains credentials.
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
  }
  if (url.port !== '6543' || !url.hostname.endsWith('.pooler.supabase.com')) {
    return value;
  }
  url.searchParams.set('pgbouncer', 'true');
  if (!url.searchParams.has('connection_limit')) {
    url.searchParams.set('connection_limit', '5');
  }
  return url.toString();
}
