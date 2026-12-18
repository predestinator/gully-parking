import type { Agreement, Day, Neighbour, Place } from './types';
import { validateWindow, windowLabel } from './windows';
import { findConflicts } from './conflicts';

export const RESPONSE_DAYS = 7;
const DAY_MS = 24 * 60 * 60000;

export type Proposal = {
  placeId: string;
  proposerId: string;
  neighbourId: string;
  rule: string;
  days: Day[];
  start: number;
  end: number;
};

export type Action =
  | { type: 'accept'; by: string }
  | { type: 'counter'; by: string; rule: string; days: Day[]; start: number; end: number }
  | { type: 'decline'; by: string }
  | { type: 'withdraw'; by: string }
  | { type: 'expire' };

export class AgreementError extends Error {}

export function isOpen(a: Agreement): boolean {
  return a.status === 'proposed' || a.status === 'countered';
}

export function propose(
  p: Proposal,
  existing: Agreement[],
  now: Date,
  id: string = crypto.randomUUID(),
): Agreement {
  if (p.proposerId === p.neighbourId) throw new AgreementError('Pick a neighbour to agree with.');
  if (!p.rule.trim()) throw new AgreementError('Write the rule in one line.');
  const bad = validateWindow(p);
  if (bad) throw new AgreementError(bad);
  const clash = findConflicts({ ...p, id }, existing, now)[0];
  if (clash) throw new AgreementError('Clashes with an agreed rule: "' + clash.rule + '" (' + windowLabel(clash) + ').');

  const at = now.toISOString();
  return {
    id,
    placeId: p.placeId,
    proposerId: p.proposerId,
    neighbourId: p.neighbourId,
    rule: p.rule.trim(),
    days: p.days,
    start: p.start,
    end: p.end,
    status: 'proposed',
    awaitingId: p.neighbourId,
    createdAt: at,
    updatedAt: at,
    expiresAt: new Date(now.getTime() + RESPONSE_DAYS * DAY_MS).toISOString(),
    history: [{ at, by: p.proposerId, action: 'propose' }],
  };
}

function otherParty(a: Agreement, who: string): string {
  return who === a.proposerId ? a.neighbourId : a.proposerId;
}

export function transition(a: Agreement, action: Action, now: Date): Agreement {
  const at = now.toISOString();

  if (action.type === 'expire') {
    if (!isOpen(a) || now < new Date(a.expiresAt)) return a;
    return { ...a, status: 'expired', awaitingId: null, updatedAt: at, history: [...a.history, { at, by: 'system', action: 'expire' }] };
  }

  if (!isOpen(a)) throw new AgreementError('This agreement is already ' + a.status + '.');
  if (now >= new Date(a.expiresAt)) throw new AgreementError('This proposal expired after ' + RESPONSE_DAYS + ' days.');

  const by = action.by;
  if (by !== a.proposerId && by !== a.neighbourId) throw new AgreementError('Only the two neighbours on this agreement can answer it.');

  const next: Agreement = { ...a, updatedAt: at, history: [...a.history, { at, by, action: action.type }] };

  switch (action.type) {
    case 'accept':
      if (by !== a.awaitingId) throw new AgreementError('Waiting on the other neighbour to answer.');
      return { ...next, status: 'confirmed', awaitingId: null };

    case 'counter': {
      if (by !== a.awaitingId) throw new AgreementError('Waiting on the other neighbour to answer.');
      if (!action.rule.trim()) throw new AgreementError('Write the new rule in one line.');
      const bad = validateWindow(action);
      if (bad) throw new AgreementError(bad);
      return {
        ...next,
        rule: action.rule.trim(),
        days: action.days,
        start: action.start,
        end: action.end,
        status: 'countered',
        awaitingId: otherParty(a, by),
        expiresAt: new Date(now.getTime() + RESPONSE_DAYS * DAY_MS).toISOString(),
      };
    }

    case 'decline':
      if (by !== a.awaitingId) throw new AgreementError('Waiting on the other neighbour to answer.');
      return { ...next, status: 'declined', awaitingId: null };

    case 'withdraw': {
      const lastMover = a.history[a.history.length - 1].by;
      if (by !== lastMover) throw new AgreementError('Only the neighbour who made the last offer can withdraw it.');
      return { ...next, status: 'withdrawn', awaitingId: null };
    }
  }
}

export function expireStale(list: Agreement[], now: Date): Agreement[] {
  return list.map(a => transition(a, { type: 'expire' }, now));
}

export function describeParties(a: Agreement, people: Neighbour[], places: Place[]): string {
  const name = (id: string) => people.find(p => p.id === id)?.name ?? id;
  const place = places.find(p => p.id === a.placeId)?.name ?? a.placeId;
  return place + ': ' + name(a.proposerId) + ' and ' + name(a.neighbourId);
}
