import { describe, expect, it } from 'vitest';
import { findConflicts } from '../shared/conflicts';
import { windowCovers, windowLabel, windowsOverlap } from '../shared/windows';
import { NOW, agreement } from './helpers';

const weekdays = [1, 2, 3, 4, 5] as const;

describe('time-window conflicts', () => {
  it('overlapping hours on a shared day conflict', () => {
    expect(windowsOverlap(
      { days: [...weekdays], start: 540, end: 1140 },
      { days: [3], start: 1080, end: 1200 },
    )).toBe(true);
  });

  it('back-to-back windows do not conflict', () => {
    expect(windowsOverlap(
      { days: [...weekdays], start: 540, end: 1140 },
      { days: [...weekdays], start: 1140, end: 1320 },
    )).toBe(false);
  });

  it('same hours on different days do not conflict', () => {
    expect(windowsOverlap(
      { days: [...weekdays], start: 540, end: 1140 },
      { days: [0, 6], start: 540, end: 1140 },
    )).toBe(false);
  });

  it('an overnight window runs into the next morning', () => {
    const overnight = { days: [5], start: 1260, end: 420 }; // Fri 9 PM to Sat 7 AM
    expect(windowsOverlap(overnight, { days: [6], start: 360, end: 480 })).toBe(true);
    expect(windowsOverlap(overnight, { days: [6], start: 420, end: 480 })).toBe(false);
  });

  it('a Sunday night window wraps into Monday morning', () => {
    expect(windowsOverlap(
      { days: [0], start: 1320, end: 120 },
      { days: [1], start: 60, end: 180 },
    )).toBe(true);
  });

  it('only flags the same place', () => {
    const existing = [agreement()];
    expect(findConflicts({ placeId: 'spot3', days: [1], start: 600, end: 700 }, existing, NOW)).toHaveLength(1);
    expect(findConflicts({ placeId: 'spot2', days: [1], start: 600, end: 700 }, existing, NOW)).toHaveLength(0);
  });

  it('ignores declined, withdrawn and expired agreements', () => {
    const gone = [
      agreement({ id: 'd', status: 'declined' }),
      agreement({ id: 'w', status: 'withdrawn' }),
      agreement({ id: 'e', status: 'proposed', expiresAt: new Date(NOW.getTime() - 1).toISOString() }),
    ];
    expect(findConflicts({ placeId: 'spot3', days: [1], start: 600, end: 700 }, gone, NOW)).toHaveLength(0);
  });

  it('a pending proposal still holds its slot', () => {
    const pending = [agreement({ status: 'proposed', awaitingId: 'suresh' })];
    expect(findConflicts({ placeId: 'spot3', days: [2], start: 600, end: 700 }, pending, NOW)).toHaveLength(1);
  });

  it('editing an agreement does not clash with itself', () => {
    expect(findConflicts({ id: 'a1', placeId: 'spot3', days: [2], start: 600, end: 700 }, [agreement()], NOW)).toHaveLength(0);
  });

  it('checks coverage in IST, not the machine timezone', () => {
    const mornings = { days: [1, 2, 3, 4, 5] as (1 | 2 | 3 | 4 | 5)[], start: 420, end: 600 };
    expect(windowCovers(mornings, new Date('2026-12-18T03:00:00Z'))).toBe(true); // 8:30 IST Friday
    expect(windowCovers(mornings, new Date('2026-12-18T05:30:00Z'))).toBe(false); // 11:00 IST
    expect(windowCovers(mornings, new Date('2026-12-19T03:00:00Z'))).toBe(false); // Saturday
  });

  it('labels windows the way neighbours say them', () => {
    expect(windowLabel({ days: [0, 1, 2, 3, 4, 5, 6], start: 0, end: 1440 })).toBe('at all times');
    expect(windowLabel({ days: [1, 2, 3, 4, 5], start: 540, end: 1140 })).toBe('weekdays, 9 AM to 7 PM');
    expect(windowLabel({ days: [0, 1, 2, 3, 4, 5, 6], start: 1260, end: 420 })).toBe('every day, 9 PM to 7 AM (next day)');
  });
});
