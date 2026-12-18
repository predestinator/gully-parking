import { describe, expect, it } from 'vitest';
import { buildNoticeMessage, checkRateLimit, prettyTag, ruleForGate, shareLinks } from '../shared/notices';
import { decideNotice } from '../amplify/functions/notify-blocked-gate/decide';
import { NEIGHBOURS, PLACES, VEHICLES, seedAgreements } from '../shared/seed';
import type { Notice } from '../shared/types';
import { NOW } from './helpers';

function notice(over: Partial<Notice> = {}): Notice {
  return {
    id: Math.random().toString(36).slice(2),
    gateId: 'gateB',
    agreementId: 'ag-gateb',
    vehicleTag: 'GA03AB1234',
    ownerId: 'suresh',
    fromId: 'rohan',
    message: '',
    channel: 'ping',
    createdAt: new Date(NOW.getTime() - 30 * 60000).toISOString(),
    ...over,
  };
}

const lane = () => ({
  places: PLACES,
  people: NEIGHBOURS,
  agreements: seedAgreements(NOW),
  notices: [] as Notice[],
  vehicles: VEHICLES,
});

describe('blocked-gate notice generation', () => {
  it('cites the agreed rule for the gate', () => {
    const rule = ruleForGate('gateB', seedAgreements(NOW), NOW);
    expect(rule?.id).toBe('ag-gateb');
    const msg = buildNoticeMessage({ from: NEIGHBOURS[1], gate: PLACES[4], vehicleTag: 'ga 03 ab 1234', rule });
    expect(msg).toContain('Rohan Dessai (House 6)');
    expect(msg).toContain('GA 03 AB 1234 is parked across Gate B, House 6');
    expect(msg).toContain('"Keep Gate B clear at all times" (at all times)');
  });

  it('says so when the gate has no agreed rule', () => {
    const msg = buildNoticeMessage({ from: NEIGHBOURS[0], gate: PLACES[3], vehicleTag: 'GA07CD4521', rule: null });
    expect(msg).toContain('no agreed rule yet');
  });

  it('formats plates with spaces and leaves odd ones alone', () => {
    expect(prettyTag('ga03ab1234')).toBe('GA 03 AB 1234');
    expect(prettyTag('22bh1234aa')).toBe('22BH1234AA');
  });

  it('builds WhatsApp and SMS links with the message encoded', () => {
    const links = shareLinks('Move please?\nThanks', '+91 98765 43210');
    expect(links.whatsapp).toBe('https://wa.me/919876543210?text=Move%20please%3F%0AThanks');
    expect(links.sms).toBe('sms:+919876543210?body=Move%20please%3F%0AThanks');
  });

  it('decideNotice logs the rule and the owner', () => {
    const d = decideNotice({ gateId: 'gateB', vehicleTag: 'GA-03-AB-1234', fromId: 'rohan', channel: 'whatsapp' }, lane(), NOW);
    expect(d.ok).toBe(true);
    if (d.ok) {
      expect(d.agreementId).toBe('ag-gateb');
      expect(d.ownerId).toBe('suresh');
      expect(d.vehicleTag).toBe('GA03AB1234');
    }
  });

  it('refuses a spot, a bad plate and your own car', () => {
    expect(decideNotice({ gateId: 'spot1', vehicleTag: 'GA03AB1234', fromId: 'rohan', channel: 'sms' }, lane(), NOW).ok).toBe(false);
    expect(decideNotice({ gateId: 'gateB', vehicleTag: 'GA1', fromId: 'rohan', channel: 'sms' }, lane(), NOW).ok).toBe(false);
    expect(decideNotice({ gateId: 'gateB', vehicleTag: 'GA01GH3344', fromId: 'rohan', channel: 'sms' }, lane(), NOW)).toMatchObject({ ok: false, reason: 'That is your own vehicle.' });
  });
});

describe('blocked-gate notice rate limiting', () => {
  it('blocks a repeat notice for the same vehicle and gate within 2 hours', () => {
    const r = checkRateLimit([notice()], 'rohan', 'GA 03 AB 1234', 'gateB', NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('Next notice in 90 min');
  });

  it('allows it again after the cooldown', () => {
    const old = notice({ createdAt: new Date(NOW.getTime() - 121 * 60000).toISOString() });
    expect(checkRateLimit([old], 'rohan', 'GA03AB1234', 'gateB', NOW).ok).toBe(true);
  });

  it('the same vehicle at a different gate is not on cooldown', () => {
    expect(checkRateLimit([notice()], 'meera', 'GA03AB1234', 'gateA', NOW).ok).toBe(true);
  });

  it('caps a vehicle at 3 notices a day across gates', () => {
    const three = [
      notice({ gateId: 'gateA', createdAt: new Date(NOW.getTime() - 20 * 3600000).toISOString() }),
      notice({ gateId: 'gateA', createdAt: new Date(NOW.getTime() - 10 * 3600000).toISOString() }),
      notice({ gateId: 'gateA', createdAt: new Date(NOW.getTime() - 5 * 3600000).toISOString() }),
    ];
    expect(checkRateLimit(three, 'rohan', 'GA03AB1234', 'gateB', NOW).ok).toBe(false);
  });

  it('notices older than a day do not count', () => {
    const old = [1, 2, 3].map(d => notice({ gateId: 'gateA', createdAt: new Date(NOW.getTime() - (24 + d) * 3600000).toISOString() }));
    expect(checkRateLimit(old, 'rohan', 'GA03AB1234', 'gateB', NOW).ok).toBe(true);
  });

  it('caps one sender at 8 notices a day', () => {
    const eight = Array.from({ length: 8 }, (_, i) =>
      notice({ vehicleTag: 'MH12EF90' + i, gateId: 'gateA', createdAt: new Date(NOW.getTime() - (3 + i) * 3600000).toISOString() }));
    const r = checkRateLimit(eight, 'rohan', 'GA07CD4521', 'gateB', NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('daily limit');
  });

  it('decideNotice applies the same limit', () => {
    const l = lane();
    l.notices = [notice({ createdAt: new Date(NOW.getTime() - 5 * 60000).toISOString() })];
    const d = decideNotice({ gateId: 'gateB', vehicleTag: 'GA03AB1234', fromId: 'rohan', channel: 'ping' }, l, NOW);
    expect(d.ok).toBe(false);
  });
});
