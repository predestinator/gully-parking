import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { notifyBlockedGate } from '../functions/notify-blocked-gate/resource';

const schema = a.schema({
  Neighbour: a.model({
    name: a.string().required(),
    home: a.string().required(),
    phone: a.phone(),
  }).authorization(allow => [allow.authenticated().to(['read', 'create', 'update'])]),

  Place: a.model({
    name: a.string().required(),
    kind: a.enum(['spot', 'gate', 'overflow']),
    lat: a.float().required(),
    lng: a.float().required(),
    note: a.string(),
    keeperId: a.string().required(),
  }).authorization(allow => [allow.authenticated().to(['read', 'create', 'update'])]),

  Agreement: a.model({
    placeId: a.id().required(),
    proposerId: a.string().required(),
    neighbourId: a.string().required(),
    rule: a.string().required(),
    days: a.integer().array().required(),
    start: a.integer().required(),
    end: a.integer().required(),
    status: a.enum(['proposed', 'countered', 'confirmed', 'declined', 'withdrawn', 'expired']),
    awaitingId: a.string(),
    expiresAt: a.datetime().required(),
    history: a.json(),
    parties: a.string().array().required(),
  })
    // Both neighbours answer the same record, so any signed-in neighbour can update it.
    // The state machine decides whose turn it is.
    .authorization(allow => [allow.authenticated().to(['read', 'create', 'update'])]),

  Notice: a.model({
    gateId: a.id().required(),
    agreementId: a.id(),
    vehicleTag: a.string().required(),
    ownerId: a.string(),
    fromId: a.string().required(),
    message: a.string().required(),
    channel: a.enum(['whatsapp', 'sms', 'copy', 'ping']),
  }).authorization(allow => [allow.authenticated().to(['read'])]),

  Vehicle: a.model({
    tag: a.string().required(),
    ownerId: a.string().required(),
    label: a.string(),
  }).authorization(allow => [allow.authenticated().to(['read', 'create', 'update'])]),

  Incident: a.model({
    noticeId: a.id().required(),
    gateId: a.id().required(),
    vehicleTag: a.string().required(),
    status: a.enum(['open', 'resolved']),
    resolvedAt: a.datetime(),
    resolution: a.string(),
  }).authorization(allow => [allow.authenticated().to(['read', 'update'])]),

  sendBlockedGateNotice: a.mutation()
    .arguments({
      gateId: a.id().required(),
      vehicleTag: a.string().required(),
      fromId: a.string().required(),
      channel: a.string().required(),
    })
    .returns(a.customType({
      ok: a.boolean().required(),
      reason: a.string(),
      retryAt: a.datetime(),
      noticeId: a.id(),
      message: a.string(),
      agreementId: a.id(),
      ownerId: a.string(),
    }))
    .handler(a.handler.function(notifyBlockedGate))
    .authorization(allow => [allow.authenticated()]),
})
  // The notice function reads the lane and writes Notice and Incident rows.
  .authorization(allow => [allow.resource(notifyBlockedGate)]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
