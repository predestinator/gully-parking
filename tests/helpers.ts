import type { Agreement } from '../shared/types';

// Friday 18 Dec 2026, 11:00 IST
export const NOW = new Date('2026-12-18T05:30:00.000Z');

export function agreement(over: Partial<Agreement> = {}): Agreement {
  const at = new Date(NOW.getTime() - 86400000).toISOString();
  return {
    id: 'a1',
    placeId: 'spot3',
    proposerId: 'rohan',
    neighbourId: 'suresh',
    rule: 'Spot 3 is Rohan\'s from 9 AM to 7 PM on weekdays',
    days: [1, 2, 3, 4, 5],
    start: 540,
    end: 1140,
    status: 'confirmed',
    awaitingId: null,
    createdAt: at,
    updatedAt: at,
    expiresAt: new Date(NOW.getTime() + 6 * 86400000).toISOString(),
    history: [{ at, by: 'rohan', action: 'propose' }],
    ...over,
  };
}
