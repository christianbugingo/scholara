import { it, expect } from 'vitest';
import { dedupeKey, similarity, normalizeSource } from './dedupe';
import type { ScholarshipInput } from '@scholara/shared';
it('separates explicit intake years and normalizes tracking parameters', () => {
  const v = {
    title: 'Sample Award',
    providerName: 'Sample University',
    intakeYear: 2027,
    isRolling: false,
  } as ScholarshipInput;
  expect(dedupeKey(v)).not.toBe(dedupeKey({ ...v, intakeYear: 2028 }));
  expect(
    normalizeSource('https://example.com/award?utm_source=rss&b=2&a=1#x'),
  ).toBe('https://example.com/award?a=1&b=2');
});
it('detects close spelling and punctuation without merging unrelated awards', () => {
  expect(
    similarity('Sample University Award', 'Sample University Award!'),
  ).toBe(1);
  expect(
    similarity('Germany Masters Award', 'Canada Research Fellowship'),
  ).toBeLessThan(0.7);
});
