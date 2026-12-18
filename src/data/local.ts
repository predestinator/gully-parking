import type { Agreement } from '../../shared/types';
import { propose as proposeAgreement, transition, expireStale, type Action, type Proposal } from '../../shared/agreements';
import { decideNotice } from '../../amplify/functions/notify-blocked-gate/decide';
import { normalizeTag } from '../../shared/notices';
import { NEIGHBOURS, PLACES, VEHICLES, seedAgreements, seedIncidents, seedNotices } from '../../shared/seed';
import type { LaneState, LaneStore, NoticeInput, NoticeOutcome } from './types';

const KEY = 'gully-parking-lane-v1';

function fresh(): LaneState {
  const now = new Date();
  return {
    neighbours: NEIGHBOURS,
    places: PLACES,
    vehicles: VEHICLES,
    agreements: seedAgreements(now),
    notices: seedNotices(now),
    incidents: seedIncidents(now),
  };
}

export class LocalStore implements LaneStore {
  readonly mode = 'local' as const;
  private state: LaneState;
  private listeners = new Set<() => void>();
  private storage: Storage | null;

  constructor(storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage) {
    this.storage = storage;
    const saved = storage?.getItem(KEY);
    this.state = saved ? JSON.parse(saved) : fresh();
  }

  async load(): Promise<LaneState> {
    this.state = { ...this.state, agreements: expireStale(this.state.agreements, new Date()) };
    return this.state;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private save(next: Partial<LaneState>) {
    this.state = { ...this.state, ...next };
    this.storage?.setItem(KEY, JSON.stringify(this.state));
    this.listeners.forEach(fn => fn());
  }

  async propose(p: Proposal): Promise<Agreement> {
    const a = proposeAgreement(p, this.state.agreements, new Date());
    this.save({ agreements: [a, ...this.state.agreements] });
    return a;
  }

  async respond(id: string, action: Action): Promise<Agreement> {
    const current = this.state.agreements.find(a => a.id === id);
    if (!current) throw new Error('Agreement not found.');
    const next = transition(current, action, new Date());
    this.save({ agreements: this.state.agreements.map(a => (a.id === id ? next : a)) });
    return next;
  }

  async sendNotice(input: NoticeInput): Promise<NoticeOutcome> {
    const now = new Date();
    const s = this.state;
    const decision = decideNotice(input, {
      places: s.places, people: s.neighbours, agreements: s.agreements, notices: s.notices, vehicles: s.vehicles,
    }, now);
    if (!decision.ok) return decision;

    const notice = {
      id: crypto.randomUUID(),
      gateId: input.gateId,
      agreementId: decision.agreementId,
      vehicleTag: decision.vehicleTag,
      ownerId: decision.ownerId,
      fromId: input.fromId,
      message: decision.message,
      channel: input.channel,
      createdAt: now.toISOString(),
    };
    const incident = {
      id: crypto.randomUUID(),
      noticeId: notice.id,
      gateId: input.gateId,
      vehicleTag: decision.vehicleTag,
      status: 'open' as const,
      openedAt: now.toISOString(),
    };
    this.save({ notices: [notice, ...s.notices], incidents: [incident, ...s.incidents] });
    return { ok: true, notice };
  }

  async resolveIncident(id: string, resolution: string): Promise<void> {
    this.save({
      incidents: this.state.incidents.map(i =>
        i.id === id ? { ...i, status: 'resolved', resolvedAt: new Date().toISOString(), resolution } : i),
    });
  }

  async reset(): Promise<void> {
    this.storage?.removeItem(KEY);
    this.save(fresh());
  }

  ownerOf(tag: string) {
    return this.state.vehicles.find(v => normalizeTag(v.tag) === normalizeTag(tag))?.ownerId ?? null;
  }
}
