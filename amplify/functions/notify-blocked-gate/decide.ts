import type { Agreement, Neighbour, Notice, Place, Vehicle } from '../../../shared/types';
import { buildNoticeMessage, checkRateLimit, findVehicle, normalizeTag, ruleForGate } from '../../../shared/notices';

export type NoticeRequest = {
  gateId: string;
  vehicleTag: string;
  fromId: string;
  channel: string;
};

export type LaneData = {
  places: Place[];
  people: Neighbour[];
  agreements: Agreement[];
  notices: Notice[];
  vehicles: Vehicle[];
};

export type Decision =
  | { ok: false; reason: string; retryAt?: string }
  | { ok: true; message: string; vehicleTag: string; agreementId: string | null; ownerId: string | null };

const CHANNELS = ['whatsapp', 'sms', 'copy', 'ping'];

// Shared by the Lambda resolver and the local demo store, so both apply the same checks.
export function decideNotice(req: NoticeRequest, lane: LaneData, now: Date): Decision {
  const gate = lane.places.find(p => p.id === req.gateId);
  if (!gate || gate.kind !== 'gate') return { ok: false, reason: 'Pick a gate on the lane map.' };

  const from = lane.people.find(p => p.id === req.fromId);
  if (!from) return { ok: false, reason: 'Unknown sender.' };

  const tag = normalizeTag(req.vehicleTag);
  if (tag.length < 6 || tag.length > 11) return { ok: false, reason: 'Enter the number plate, like GA 03 AB 1234.' };
  if (!CHANNELS.includes(req.channel)) return { ok: false, reason: 'Unknown channel.' };

  const vehicle = findVehicle(tag, lane.vehicles);
  if (vehicle && vehicle.ownerId === req.fromId) return { ok: false, reason: 'That is your own vehicle.' };

  const rate = checkRateLimit(lane.notices, req.fromId, tag, gate.id, now);
  if (!rate.ok) return rate;

  const rule = ruleForGate(gate.id, lane.agreements, now);
  return {
    ok: true,
    message: buildNoticeMessage({ from, gate, vehicleTag: tag, rule }),
    vehicleTag: tag,
    agreementId: rule?.id ?? null,
    ownerId: vehicle?.ownerId ?? null,
  };
}
