import { describe, it, expect } from 'vitest';
import { deadlineRange, deadlineState, daysUntil } from './index';
describe('UTC deadline boundaries', () => {
  it('closing soon includes the next 30 UTC calendar days', () => {
    const range = deadlineRange(
      'closingSoon',
      new Date('2026-12-02T23:59:59Z'),
    );
    expect(range.from.toISOString()).toBe('2026-12-02T00:00:00.000Z');
    expect(range.through.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
  it('uses calendar months and clamps end-of-month overflow', () => {
    expect(
      deadlineRange(
        'next3Months',
        new Date('2026-01-31'),
      ).through.toISOString(),
    ).toBe('2026-04-30T00:00:00.000Z');
  });
  it('does not invent a deadline for rolling or unspecified awards', () => {
    expect(deadlineState({ isRolling: true, deadline: null })).toBe('rolling');
    expect(deadlineState({ isRolling: false, deadline: null })).toBe('unknown');
  });
  it('keeps a closed page for 30 days and returns gone on day 31', () => {
    const item = { isRolling: false, deadline: '2026-12-01T00:00:00Z' };
    expect(deadlineState(item, '2026-12-01T23:59:59Z')).toBe('open');
    expect(deadlineState(item, '2026-12-02')).toBe('closed');
    expect(deadlineState(item, '2026-12-31')).toBe('closed');
    expect(deadlineState(item, '2027-01-01')).toBe('gone');
    expect(daysUntil(item.deadline, '2026-12-02')).toBe(-1);
  });
});
