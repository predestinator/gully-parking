import type { Agreement, AgreementStatus, Notice, NoticeChannel, Place, PlaceKind } from '../../../shared/types';

type Row = Record<string, any>;

export function toPlace(r: Row): Place {
  return { id: r.id, name: r.name, kind: r.kind as PlaceKind, lat: r.lat, lng: r.lng, note: r.note ?? '', keeperId: r.keeperId };
}

export function toAgreement(r: Row): Agreement {
  return {
    id: r.id,
    placeId: r.placeId,
    proposerId: r.proposerId,
    neighbourId: r.neighbourId,
    rule: r.rule,
    days: (r.days ?? []).filter((d: number | null) => d !== null),
    start: r.start,
    end: r.end,
    status: r.status as AgreementStatus,
    awaitingId: r.awaitingId ?? null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    expiresAt: r.expiresAt,
    history: typeof r.history === 'string' ? JSON.parse(r.history) : (r.history ?? []),
  };
}

export function toNotice(r: Row): Notice {
  return {
    id: r.id,
    gateId: r.gateId,
    agreementId: r.agreementId ?? null,
    vehicleTag: r.vehicleTag,
    ownerId: r.ownerId ?? null,
    fromId: r.fromId,
    message: r.message,
    channel: (r.channel ?? 'ping') as NoticeChannel,
    createdAt: r.createdAt,
  };
}
