import type { Day, TimeWindow } from './types';

const DAY = 1440;
const WEEK = 7 * DAY;

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function toClock(min: number): string {
  if (min === DAY) return 'midnight';
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return (h + (m ? ':' + String(m).padStart(2, '0') : '')) + (h24 < 12 ? ' AM' : ' PM');
}

export function daysLabel(days: Day[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  const key = sorted.join(',');
  if (key === '0,1,2,3,4,5,6') return 'every day';
  if (key === '1,2,3,4,5') return 'weekdays';
  if (key === '0,6') return 'weekends';
  return sorted.map(d => DAY_NAMES[d]).join(', ');
}

export function windowLabel(w: TimeWindow): string {
  if (w.start === 0 && w.end === DAY && w.days.length === 7) return 'at all times';
  const overnight = w.end <= w.start ? ' (next day)' : '';
  return daysLabel(w.days) + ', ' + toClock(w.start) + ' to ' + toClock(w.end) + overnight;
}

// Each window becomes minute ranges on a 0..10080 week line, split at the week edge.
function ranges(w: TimeWindow): [number, number][] {
  const out: [number, number][] = [];
  const length = w.end > w.start ? w.end - w.start : DAY - w.start + w.end;
  for (const d of w.days) {
    const from = d * DAY + w.start;
    const to = from + length;
    if (to <= WEEK) out.push([from, to]);
    else out.push([from, WEEK], [0, to - WEEK]);
  }
  return out;
}

export function windowsOverlap(a: TimeWindow, b: TimeWindow): boolean {
  for (const [a1, a2] of ranges(a)) {
    for (const [b1, b2] of ranges(b)) {
      if (a1 < b2 && b1 < a2) return true;
    }
  }
  return false;
}

// IST wall clock, whatever the device timezone is.
export function istMoment(at: Date): { day: Day; minute: number } {
  const ist = new Date(at.getTime() + 330 * 60000);
  return { day: ist.getUTCDay() as Day, minute: ist.getUTCHours() * 60 + ist.getUTCMinutes() };
}

export function windowCovers(w: TimeWindow, at: Date): boolean {
  const { day, minute } = istMoment(at);
  return windowsOverlap(w, { days: [day], start: minute, end: minute + 1 });
}

export function validateWindow(w: TimeWindow): string | null {
  if (w.days.length === 0) return 'Pick at least one day.';
  if (w.days.some(d => d < 0 || d > 6)) return 'Days must be between Sunday and Saturday.';
  if (w.start < 0 || w.start >= DAY || w.end < 0 || w.end > DAY) return 'Times must be within one day.';
  if (w.start === w.end && w.end !== DAY) return 'Start and end time are the same.';
  return null;
}
