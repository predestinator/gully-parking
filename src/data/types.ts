import type { Agreement, Incident, Neighbour, Notice, NoticeChannel, Place, Vehicle } from '../../shared/types';
import type { Action, Proposal } from '../../shared/agreements';

export type LaneState = {
  neighbours: Neighbour[];
  places: Place[];
  vehicles: Vehicle[];
  agreements: Agreement[];
  notices: Notice[];
  incidents: Incident[];
};

export type NoticeInput = {
  gateId: string;
  vehicleTag: string;
  fromId: string;
  channel: NoticeChannel;
};

export type NoticeOutcome =
  | { ok: true; notice: Notice }
  | { ok: false; reason: string; retryAt?: string };

export interface LaneStore {
  readonly mode: 'local' | 'amplify';
  load(): Promise<LaneState>;
  subscribe(fn: () => void): () => void;
  propose(p: Proposal): Promise<Agreement>;
  respond(id: string, action: Action): Promise<Agreement>;
  sendNotice(input: NoticeInput): Promise<NoticeOutcome>;
  resolveIncident(id: string, resolution: string): Promise<void>;
  reset?(): Promise<void>;
}
