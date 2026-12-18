import type { Schema } from '../../data/resource';
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime';
import { decideNotice, type NoticeRequest } from './decide';
import { toAgreement, toNotice, toPlace } from './records';

const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(
  process.env as Parameters<typeof getAmplifyDataClientConfig>[0],
);
Amplify.configure(resourceConfig, libraryOptions);
const client = generateClient<Schema>();

type Args = Schema['sendBlockedGateNotice']['args'];
type Result = Schema['sendBlockedGateNotice']['returnType'];

export const handler = async (event: { arguments: Args }): Promise<Result> => {
  const req = event.arguments as NoticeRequest;
  const now = new Date();

  const [places, people, agreements, notices, vehicles] = await Promise.all([
    client.models.Place.list({ limit: 200 }),
    client.models.Neighbour.list({ limit: 200 }),
    client.models.Agreement.list({ limit: 500 }),
    client.models.Notice.list({ limit: 1000 }),
    client.models.Vehicle.list({ limit: 500 }),
  ]);

  const decision = decideNotice(req, {
    places: places.data.map(toPlace),
    people: people.data.map(p => ({ id: p.id, name: p.name, home: p.home, phone: p.phone ?? undefined })),
    agreements: agreements.data.map(toAgreement),
    notices: notices.data.map(toNotice),
    vehicles: vehicles.data.map(v => ({ tag: v.tag, ownerId: v.ownerId, label: v.label ?? '' })),
  }, now);

  if (!decision.ok) return { ok: false, reason: decision.reason, retryAt: decision.retryAt ?? null };

  const saved = await client.models.Notice.create({
    gateId: req.gateId,
    agreementId: decision.agreementId ?? undefined,
    vehicleTag: decision.vehicleTag,
    ownerId: decision.ownerId ?? undefined,
    fromId: req.fromId,
    message: decision.message,
    channel: req.channel as Schema['Notice']['type']['channel'],
  });
  if (saved.errors || !saved.data) {
    return { ok: false, reason: 'Could not save the notice. Try again.' };
  }

  await client.models.Incident.create({
    noticeId: saved.data.id,
    gateId: req.gateId,
    vehicleTag: decision.vehicleTag,
    status: 'open',
  });

  return {
    ok: true,
    noticeId: saved.data.id,
    message: decision.message,
    agreementId: decision.agreementId,
    ownerId: decision.ownerId,
  };
};
