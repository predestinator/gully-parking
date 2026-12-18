import type { Agreement, Neighbour, Notice, Place, Vehicle } from './types';
import { windowCovers, windowLabel } from './windows';

export const COOLDOWN_MINUTES = 120;
export const MAX_PER_VEHICLE_PER_DAY = 3;
export const MAX_PER_SENDER_PER_DAY = 8;
const DAY_MS = 24 * 60 * 60000;

export function normalizeTag(tag: string): string {
  return tag.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function prettyTag(tag: string): string {
  const t = normalizeTag(tag);
  const m = t.match(/^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/);
  return m ? m.slice(1).join(' ') : t;
}

export function findVehicle(tag: string, vehicles: Vehicle[]): Vehicle | undefined {
  const t = normalizeTag(tag);
  return vehicles.find(v => normalizeTag(v.tag) === t);
}

// The confirmed rule for this gate that applies right now wins. A gate kept clear at all
// times beats a narrower rule, so the notice cites the strictest thing both sides agreed.
export function ruleForGate(gateId: string, agreements: Agreement[], now: Date): Agreement | null {
  const live = agreements.filter(a => a.placeId === gateId && a.status === 'confirmed');
  const current = live.filter(a => windowCovers(a, now));
  const pool = current.length ? current : live;
  return pool.sort((a, b) => b.days.length - a.days.length)[0] ?? null;
}

export function buildNoticeMessage(opts: {
  from: Neighbour;
  gate: Place;
  vehicleTag: string;
  rule: Agreement | null;
}): string {
  const tag = prettyTag(opts.vehicleTag);
  const lines = [
    'Namaskar from ' + opts.from.name + ' (' + opts.from.home + ').',
    'Your vehicle ' + tag + ' is parked across ' + opts.gate.name + '.',
  ];
  if (opts.rule) {
    lines.push('Our lane agreed: "' + opts.rule.rule + '" (' + windowLabel(opts.rule) + ').');
  } else {
    lines.push('This gate has no agreed rule yet, so this is only a heads-up.');
  }
  lines.push('Could you move it when you get a moment? Thank you.');
  return lines.join('\n');
}

export type RateCheck = { ok: true } | { ok: false; reason: string; retryAt?: string };

export function checkRateLimit(notices: Notice[], fromId: string, vehicleTag: string, gateId: string, now: Date): RateCheck {
  const tag = normalizeTag(vehicleTag);
  const t = now.getTime();
  const recent = notices.filter(n => t - new Date(n.createdAt).getTime() < DAY_MS && new Date(n.createdAt).getTime() <= t);

  const sameSpot = recent
    .filter(n => normalizeTag(n.vehicleTag) === tag && n.gateId === gateId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (sameSpot) {
    const retry = new Date(sameSpot.createdAt).getTime() + COOLDOWN_MINUTES * 60000;
    if (retry > t) {
      const mins = Math.ceil((retry - t) / 60000);
      return { ok: false, reason: 'This vehicle was already sent a notice about this gate. Next notice in ' + mins + ' min.', retryAt: new Date(retry).toISOString() };
    }
  }

  if (recent.filter(n => normalizeTag(n.vehicleTag) === tag).length >= MAX_PER_VEHICLE_PER_DAY) {
    return { ok: false, reason: 'This vehicle already got ' + MAX_PER_VEHICLE_PER_DAY + ' notices today. Talk to the owner in person or ask the society committee.' };
  }

  if (recent.filter(n => n.fromId === fromId).length >= MAX_PER_SENDER_PER_DAY) {
    return { ok: false, reason: 'You have sent ' + MAX_PER_SENDER_PER_DAY + ' notices today, which is the daily limit.' };
  }

  return { ok: true };
}

export function shareLinks(message: string, phone?: string): { whatsapp: string; sms: string } {
  const text = encodeURIComponent(message);
  const digits = phone ? phone.replace(/\D/g, '') : '';
  return {
    whatsapp: 'https://wa.me/' + digits + '?text=' + text,
    sms: 'sms:' + (digits ? '+' + digits : '') + '?body=' + text,
  };
}
