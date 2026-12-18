import { describe, expect, it } from 'vitest';
import { AgreementError, expireStale, propose, transition } from '../shared/agreements';
import { NOW, agreement } from './helpers';

const draft = {
  placeId: 'spot1',
  proposerId: 'meera',
  neighbourId: 'fatima',
  rule: 'Spot 1 is Meera\'s on weekday mornings',
  days: [1, 2, 3, 4, 5] as (0 | 1 | 2 | 3 | 4 | 5 | 6)[],
  start: 420,
  end: 660,
};

describe('agreement state machine', () => {
  it('a proposal waits on the neighbour', () => {
    const a = propose(draft, [], NOW, 'p1');
    expect(a.status).toBe('proposed');
    expect(a.awaitingId).toBe('fatima');
  });

  it('the neighbour accepting confirms it', () => {
    const a = propose(draft, [], NOW, 'p1');
    const b = transition(a, { type: 'accept', by: 'fatima' }, NOW);
    expect(b.status).toBe('confirmed');
    expect(b.awaitingId).toBeNull();
    expect(b.history.map(h => h.action)).toEqual(['propose', 'accept']);
  });

  it('the proposer cannot accept their own proposal', () => {
    const a = propose(draft, [], NOW, 'p1');
    expect(() => transition(a, { type: 'accept', by: 'meera' }, NOW)).toThrow(AgreementError);
  });

  it('a counter swaps whose turn it is, and the proposer can then accept', () => {
    const a = propose(draft, [], NOW, 'p1');
    const c = transition(a, { type: 'counter', by: 'fatima', rule: 'Spot 1 is Meera\'s until 10 AM', days: draft.days, start: 420, end: 600 }, NOW);
    expect(c.status).toBe('countered');
    expect(c.awaitingId).toBe('meera');
    expect(c.end).toBe(600);

    const done = transition(c, { type: 'accept', by: 'meera' }, NOW);
    expect(done.status).toBe('confirmed');
  });

  it('counters can go back and forth', () => {
    const a = propose(draft, [], NOW, 'p1');
    const c1 = transition(a, { type: 'counter', by: 'fatima', rule: 'Until 10', days: draft.days, start: 420, end: 600 }, NOW);
    const c2 = transition(c1, { type: 'counter', by: 'meera', rule: 'Until 10:30', days: draft.days, start: 420, end: 630 }, NOW);
    expect(c2.awaitingId).toBe('fatima');
    expect(transition(c2, { type: 'accept', by: 'fatima' }, NOW).status).toBe('confirmed');
  });

  it('decline closes the proposal', () => {
    const a = propose(draft, [], NOW, 'p1');
    expect(transition(a, { type: 'decline', by: 'fatima' }, NOW).status).toBe('declined');
  });

  it('only the last mover can withdraw', () => {
    const a = propose(draft, [], NOW, 'p1');
    expect(() => transition(a, { type: 'withdraw', by: 'fatima' }, NOW)).toThrow(/last offer/);
    expect(transition(a, { type: 'withdraw', by: 'meera' }, NOW).status).toBe('withdrawn');
  });

  it('someone outside the agreement cannot answer it', () => {
    const a = propose(draft, [], NOW, 'p1');
    expect(() => transition(a, { type: 'accept', by: 'anita' }, NOW)).toThrow(/two neighbours/);
  });

  it('a confirmed agreement cannot change', () => {
    const a = agreement();
    expect(() => transition(a, { type: 'decline', by: 'suresh' }, NOW)).toThrow(/already confirmed/);
  });

  it('expires after 7 days without an answer', () => {
    const a = propose(draft, [], NOW, 'p1');
    const later = new Date(NOW.getTime() + 7 * 86400000);
    expect(expireStale([a], later)[0].status).toBe('expired');
    expect(expireStale([a], NOW)[0].status).toBe('proposed');
    expect(() => transition(a, { type: 'accept', by: 'fatima' }, later)).toThrow(/expired/);
  });

  it('confirmed agreements never expire', () => {
    const a = agreement({ expiresAt: new Date(NOW.getTime() - 1000).toISOString() });
    expect(expireStale([a], NOW)[0].status).toBe('confirmed');
  });

  it('rejects proposing to yourself and an empty rule', () => {
    expect(() => propose({ ...draft, neighbourId: 'meera' }, [], NOW)).toThrow(/neighbour/);
    expect(() => propose({ ...draft, rule: '  ' }, [], NOW)).toThrow(/rule/);
  });

  it('rejects a proposal that clashes with a confirmed rule', () => {
    const existing = agreement({ placeId: 'spot1' });
    expect(() => propose(draft, [existing], NOW)).toThrow(/Clashes/);
  });
});
