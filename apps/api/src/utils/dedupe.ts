import { createHash } from 'node:crypto';
import type { ScholarshipInput } from '@scholara/shared';
export function dedupeKey(v: ScholarshipInput) {
  const year = v.deadline?.slice(0, 4) ?? 'rolling';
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
