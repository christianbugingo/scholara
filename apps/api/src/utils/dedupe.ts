import { createHash } from 'node:crypto';
import type { ScholarshipInput } from '@scholara/shared';
export function dedupeKey(v: ScholarshipInput) {
  const year = String(
    v.intakeYear ??
      v.deadline?.slice(0, 4) ??
      (v.isRolling ? 'rolling' : 'unspecified'),
  );
  return createHash('sha256')
    .update(
      [v.providerName, v.title, year]
        .map((s) =>
          s
            .toLowerCase()
            .normalize('NFKD')
            .replace(/[^a-z0-9]/g, ''),
        )
        .join('|'),
    )
    .digest('hex');
}

export function normalizeSource(value: string) {
  const url = new URL(value);
  url.hash = '';
  for (const key of [...url.searchParams.keys()])
    if (/^utm_|^(fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href;
}
export function similarity(a: string, b: string) {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  const x = normalize(a),
    y = normalize(b);
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const pairs = new Map<string, number>();
  for (let i = 0; i < x.length - 1; i++) {
    const k = x.slice(i, i + 2);
    pairs.set(k, (pairs.get(k) ?? 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < y.length - 1; i++) {
    const k = y.slice(i, i + 2),
      n = pairs.get(k) ?? 0;
    if (n) {
      overlap++;
      pairs.set(k, n - 1);
    }
  }
  return (2 * overlap) / (x.length + y.length - 2);
}
