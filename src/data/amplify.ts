import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';
import type { Agreement, Incident, Notice } from '../../shared/types';
import { propose as proposeAgreement, transition, expireStale, AgreementError, type Action, type Proposal } from '../../shared/agreements';
import { toAgreement, toNotice, toPlace } from '../../amplify/functions/notify-blocked-gate/records';
import { NEIGHBOURS, PLACES, VEHICLES, seedAgreements, seedNotices } from '../../shared/seed';
import type { LaneState, LaneStore, NoticeInput, NoticeOutcome } from './types';

const client = generateClient<Schema>();

function check<T>(res: { data: T | null; errors?: readonly { message: string }[] }): T {
  if (res.errors?.length) throw new Error(res.errors.map(e => e.message).join(' '));
  if (res.data === null) throw new Error('No data returned.');
  return res.data;
}

export class AmplifyStore implements LaneStore {
  readonly mode = 'amplify' as const;
  private listeners = new Set<() => void>();
  private watching = false;

  async load(): Promise<LaneState> {
    if ((await client.models.Place.list({ limit: 1 })).data.length === 0) await this.seed();
    const [neighbours, places, vehicles, agreements, notices, incidents] = await Promise.all([
      client.models.Neighbour.list({ limit: 200 }),
      client.models.Place.list({ limit: 200 }),
      client.models.Vehicle.list({ limit: 500 }),
      client.models.Agreement.list({ limit: 500 }),
      client.models.Notice.list({ limit: 1000 }),
      client.models.Incident.list({ limit: 1000 }),
    ]);
    this.watch();
    return {
      neighbours: neighbours.data.map(n => ({ id: n.id, name: n.name, home: n.home, phone: n.phone ?? undefined })),
      places: places.data.map(toPlace),
      vehicles: vehicles.data.map(v => ({ tag: v.tag, ownerId: v.ownerId, label: v.label ?? '' })),
      agreements: expireStale(agreements.data.map(toAgreement), new Date()),
      notices: notices.data.map(toNotice).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      incidents: incidents.data.map((i): Incident => ({
        id: i.id,
        noticeId: i.noticeId,
        gateId: i.gateId,
        vehicleTag: i.vehicleTag,
        status: (i.status ?? 'open') as Incident['status'],
        openedAt: i.createdAt,
        resolvedAt: i.resolvedAt ?? undefined,
        resolution: i.resolution ?? undefined,
      })).sort((a, b) => b.openedAt.localeCompare(a.openedAt)),
    };
  }

  private watch() {
    if (this.watching) return;
    this.watching = true;
    const bump = () => this.listeners.forEach(fn => fn());
    client.models.Agreement.observeQuery().subscribe({ next: bump });
    client.models.Notice.observeQuery().subscribe({ next: bump });
    client.models.Incident.observeQuery().subscribe({ next: bump });
  }

  // First sign-in on a fresh backend fills the lane with the sample data.
  private async seed() {
    const ids = new Map<string, string>();
    for (const n of NEIGHBOURS) {
      const saved = check(await client.models.Neighbour.create({ name: n.name, home: n.home }));
      ids.set(n.id, saved.id);
    }
    const who = (id: string) => ids.get(id) ?? id;
    for (const p of PLACES) {
      const saved = check(await client.models.Place.create({ name: p.name, kind: p.kind, lat: p.lat, lng: p.lng, note: p.note, keeperId: who(p.keeperId) }));
      ids.set(p.id, saved.id);
    }
    for (const v of VEHICLES) {
      await client.models.Vehicle.create({ tag: v.tag, ownerId: who(v.ownerId), label: v.label });
    }
    const now = new Date();
    for (const ag of seedAgreements(now)) {
      const saved = check(await client.models.Agreement.create({
        ...this.row(ag),
        placeId: ids.get(ag.placeId)!,
        proposerId: who(ag.proposerId),
        neighbourId: who(ag.neighbourId),
        awaitingId: ag.awaitingId ? who(ag.awaitingId) : null,
        parties: [who(ag.proposerId), who(ag.neighbourId)],
        history: JSON.stringify(ag.history.map(h => ({ ...h, by: h.by === 'system' ? h.by : who(h.by) }))),
      }));
      ids.set(ag.id, saved.id);
    }
    // Notices can only be written by the Lambda, so seed them through the mutation.
    for (const n of seedNotices(now)) {
      await client.mutations.sendBlockedGateNotice({ gateId: ids.get(n.gateId)!, vehicleTag: n.vehicleTag, fromId: who(n.fromId), channel: n.channel });
    }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private async agreements(): Promise<Agreement[]> {
    return (await client.models.Agreement.list({ limit: 500 })).data.map(toAgreement);
  }

  private row(a: Agreement) {
    return {
      placeId: a.placeId,
      proposerId: a.proposerId,
      neighbourId: a.neighbourId,
      rule: a.rule,
      days: a.days,
      start: a.start,
      end: a.end,
      status: a.status,
      awaitingId: a.awaitingId,
      expiresAt: a.expiresAt,
      history: JSON.stringify(a.history),
      parties: [a.proposerId, a.neighbourId],
    };
  }

  async propose(p: Proposal): Promise<Agreement> {
    const a = proposeAgreement(p, await this.agreements(), new Date());
    const saved = check(await client.models.Agreement.create(this.row(a)));
    return toAgreement(saved);
  }

  async respond(id: string, action: Action): Promise<Agreement> {
    const current = (await this.agreements()).find(a => a.id === id);
    if (!current) throw new AgreementError('Agreement not found.');
    const next = transition(current, action, new Date());
    const { parties: _parties, ...changes } = this.row(next);
    check(await client.models.Agreement.update({ id, ...changes }));
    return next;
  }

  async sendNotice(input: NoticeInput): Promise<NoticeOutcome> {
    const res = check(await client.mutations.sendBlockedGateNotice(input));
    if (!res.ok) return { ok: false, reason: res.reason ?? 'Notice not sent.', retryAt: res.retryAt ?? undefined };
    const notice: Notice = {
      id: res.noticeId!,
      gateId: input.gateId,
      agreementId: res.agreementId ?? null,
      vehicleTag: input.vehicleTag,
      ownerId: res.ownerId ?? null,
      fromId: input.fromId,
      message: res.message ?? '',
      channel: input.channel,
      createdAt: new Date().toISOString(),
    };
    return { ok: true, notice };
  }

  async resolveIncident(id: string, resolution: string): Promise<void> {
    check(await client.models.Incident.update({ id, status: 'resolved', resolvedAt: new Date().toISOString(), resolution }));
  }
}
