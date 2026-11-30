import { describe, expect, it } from 'vitest';
import { clampStartDate, nextMonthFirst, pendingStart, startDateRange } from '@/lib/period';

describe('future start dates', () => {
  it('next month first handles month and year ends', () => {
    expect(nextMonthFirst('2026-11-30')).toBe('2026-12-01');
    expect(nextMonthFirst('2026-12-31')).toBe('2027-01-01');
    expect(nextMonthFirst('2026-02-10')).toBe('2026-03-01');
  });
  it('range runs from 7 days back (not before the 1st) to the 7th of next month', () => {
    expect(startDateRange('2026-11-30')).toEqual({ min: '2026-11-23', max: '2026-12-07', nextFirst: '2026-12-01' });
    expect(startDateRange('2026-11-04').min).toBe('2026-11-01');
  });
  it('clamps outside the range', () => {
    expect(clampStartDate('2026-12-20', '2026-11-30')).toBe('2026-12-07');
    expect(clampStartDate('2026-10-01', '2026-11-30')).toBe('2026-11-23');
    expect(clampStartDate('2026-12-03', '2026-11-30')).toBe('2026-12-03');
  });
  it('pendingStart is set only while the first plan starts later', () => {
    const plan = { income: 1, bills: 0, savings: 0, createdAt: 1, effectiveFrom: '2026-12-01' };
    expect(pendingStart([plan], '2026-11-30')).toBe('2026-12-01');
    expect(pendingStart([plan], '2026-12-01')).toBeNull();
    expect(pendingStart([], '2026-11-30')).toBeNull();
  });
});
