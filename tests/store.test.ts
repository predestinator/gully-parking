import { describe, expect, it } from 'vitest';
import { LocalStore } from '../src/data/local';

describe('local demo store', () => {
  it('loads the sample lane', async () => {
    const s = new LocalStore(null);
    const lane = await s.load();
    expect(lane.places.filter(p => p.kind === 'gate')).toHaveLength(2);
    expect(lane.agreements.length).toBeGreaterThan(3);
  });

  it('runs a proposal through to confirmation', async () => {
    const s = new LocalStore(null);
    const a = await s.propose({ placeId: 'spot1', proposerId: 'meera', neighbourId: 'anita', rule: 'Spot 1 is Meera\'s before 9 AM', days: [1, 2, 3, 4, 5], start: 360, end: 540 });
    const b = await s.respond(a.id, { type: 'accept', by: 'anita' });
    expect(b.status).toBe('confirmed');
    expect((await s.load()).agreements[0].status).toBe('confirmed');
  });

  it('sends a notice, logs an incident, then rate limits the repeat', async () => {
    const s = new LocalStore(null);
    const first = await s.sendNotice({ gateId: 'gateB', vehicleTag: 'GA07CD4521', fromId: 'rohan', channel: 'whatsapp' });
    expect(first.ok).toBe(true);
    const lane = await s.load();
    expect(lane.incidents[0].vehicleTag).toBe('GA07CD4521');

    const again = await s.sendNotice({ gateId: 'gateB', vehicleTag: 'GA07CD4521', fromId: 'rohan', channel: 'whatsapp' });
    expect(again.ok).toBe(false);
  });

  it('reset brings back the sample data', async () => {
    const s = new LocalStore(null);
    await s.sendNotice({ gateId: 'gateA', vehicleTag: 'GA07CD4521', fromId: 'meera', channel: 'sms' });
    await s.reset!();
    expect((await s.load()).notices).toHaveLength(2);
  });
});
