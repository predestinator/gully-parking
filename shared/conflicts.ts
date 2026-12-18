import type { Agreement, TimeWindow } from './types';
import { windowsOverlap } from './windows';

type Candidate = TimeWindow & { id?: string; placeId: string };

const LIVE = new Set(['proposed', 'countered', 'confirmed']);

function stillLive(a: Agreement, now: Date): boolean {
  if (!LIVE.has(a.status)) return false;
  if (a.status !== 'confirmed' && now >= new Date(a.expiresAt)) return false;
  return true;
}

export function findConflicts(candidate: Candidate, existing: Agreement[], now: Date): Agreement[] {
  return existing.filter(a =>
    a.id !== candidate.id &&
    a.placeId === candidate.placeId &&
    stillLive(a, now) &&
    windowsOverlap(candidate, a),
  );
}
