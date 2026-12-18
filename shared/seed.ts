import type { Agreement, Incident, Neighbour, Notice, Place, Vehicle } from './types';

export const LANE = {
  name: 'Bhatwadi lane, Santa Cruz',
  city: 'Goa',
  center: [15.4732, 73.8469] as [number, number],
  zoom: 18,
};

export const NEIGHBOURS: Neighbour[] = [
  { id: 'meera', name: 'Meera Naik', home: 'House 4' },
  { id: 'rohan', name: 'Rohan Dessai', home: 'House 6' },
  { id: 'fatima', name: 'Fatima Sheikh', home: 'House 7' },
  { id: 'suresh', name: 'Suresh Kamat', home: 'House 9' },
  { id: 'anita', name: 'Anita Fernandes', home: 'House 11' },
];

export const PLACES: Place[] = [
  { id: 'spot1', name: 'Spot 1, under the mango tree', kind: 'spot', lat: 15.47348, lng: 73.84769, note: 'Fits one hatchback', keeperId: 'meera' },
  { id: 'spot2', name: 'Spot 2, shared driveway', kind: 'spot', lat: 15.47322, lng: 73.84789, note: 'Two scooters or one car', keeperId: 'fatima' },
  { id: 'spot3', name: 'Spot 3, by House 6', kind: 'spot', lat: 15.47301, lng: 73.84813, note: 'Beside Gate B', keeperId: 'rohan' },
  { id: 'gateA', name: 'Gate A, House 4', kind: 'gate', lat: 15.47336, lng: 73.84779, note: 'Meera takes her scooter out at 8:30 AM', keeperId: 'meera' },
  { id: 'gateB', name: 'Gate B, House 6', kind: 'gate', lat: 15.47308, lng: 73.84805, note: 'Rohan parks his car inside', keeperId: 'rohan' },
  { id: 'corner', name: 'Corner by the well', kind: 'overflow', lat: 15.47278, lng: 73.84839, note: 'Visitor overflow on festival nights', keeperId: 'anita' },
];

export const VEHICLES: Vehicle[] = [
  { tag: 'GA03AB1234', ownerId: 'suresh', label: 'White Swift' },
  { tag: 'GA07CD4521', ownerId: 'anita', label: 'Grey Activa' },
  { tag: 'MH12EF9087', ownerId: 'fatima', label: 'Blue i20' },
  { tag: 'GA01GH3344', ownerId: 'rohan', label: 'Silver WagonR' },
];

const WEEKDAYS = [1, 2, 3, 4, 5] as const;

function daysAgo(now: Date, d: number, hour = 10): string {
  const t = new Date(now.getTime() - d * 86400000);
  t.setUTCHours(hour - 5, 30, 0, 0);
  return t.toISOString();
}

export function seedAgreements(now: Date): Agreement[] {
  const mk = (a: Partial<Agreement> & Pick<Agreement, 'id' | 'placeId' | 'proposerId' | 'neighbourId' | 'rule' | 'days' | 'start' | 'end' | 'status'>): Agreement => {
    const created = a.createdAt ?? daysAgo(now, 12);
    return {
      awaitingId: null,
      createdAt: created,
      updatedAt: created,
      expiresAt: new Date(new Date(created).getTime() + 7 * 86400000).toISOString(),
      history: [{ at: created, by: a.proposerId, action: 'propose' }],
      ...a,
    } as Agreement;
  };

  return [
    mk({
      id: 'ag-spot3', placeId: 'spot3', proposerId: 'rohan', neighbourId: 'suresh',
      rule: 'Spot 3 is Rohan\'s from 9 AM to 7 PM on weekdays',
      days: [...WEEKDAYS], start: 540, end: 1140, status: 'confirmed',
      history: [
        { at: daysAgo(now, 12), by: 'rohan', action: 'propose' },
        { at: daysAgo(now, 11), by: 'suresh', action: 'accept' },
      ],
    }),
    mk({
      id: 'ag-gateb', placeId: 'gateB', proposerId: 'rohan', neighbourId: 'suresh',
      rule: 'Keep Gate B clear at all times',
      days: [0, 1, 2, 3, 4, 5, 6], start: 0, end: 1440, status: 'confirmed',
      history: [
        { at: daysAgo(now, 20), by: 'rohan', action: 'propose' },
        { at: daysAgo(now, 20, 18), by: 'suresh', action: 'accept' },
      ],
    }),
    mk({
      id: 'ag-gatea', placeId: 'gateA', proposerId: 'meera', neighbourId: 'fatima',
      rule: 'Keep Gate A clear on weekday mornings',
      days: [...WEEKDAYS], start: 420, end: 600, status: 'confirmed',
    }),
    mk({
      id: 'ag-corner', placeId: 'corner', proposerId: 'anita', neighbourId: 'meera',
      rule: 'Festival visitor overflow uses the corner after 9 PM',
      days: [0, 1, 2, 3, 4, 5, 6], start: 1260, end: 420, status: 'proposed',
      awaitingId: 'meera',
      createdAt: daysAgo(now, 1),
      expiresAt: new Date(now.getTime() + 6 * 86400000).toISOString(),
      history: [{ at: daysAgo(now, 1), by: 'anita', action: 'propose' }],
    }),
    mk({
      id: 'ag-spot2', placeId: 'spot2', proposerId: 'fatima', neighbourId: 'anita',
      rule: 'Spot 2 is for Fatima\'s visitors on Sunday afternoons',
      days: [0], start: 720, end: 1080, status: 'countered',
      awaitingId: 'fatima',
      createdAt: daysAgo(now, 3),
      expiresAt: new Date(now.getTime() + 5 * 86400000).toISOString(),
      history: [
        { at: daysAgo(now, 3), by: 'fatima', action: 'propose' },
        { at: daysAgo(now, 2), by: 'anita', action: 'counter', note: 'Sunday mornings, Anita needs it for the vegetable van' },
      ],
    }),
  ];
}

export function seedNotices(now: Date): Notice[] {
  return [
    {
      id: 'nt-1', gateId: 'gateA', agreementId: 'ag-gatea', vehicleTag: 'MH12EF9087', ownerId: 'fatima', fromId: 'meera',
      message: 'Namaskar from Meera Naik (House 4).\nYour vehicle MH 12 EF 9087 is parked across Gate A, House 4.\nOur lane agreed: "Keep Gate A clear on weekday mornings" (weekdays, 7 AM to 10 AM).\nCould you move it when you get a moment? Thank you.',
      channel: 'whatsapp', createdAt: daysAgo(now, 6, 8),
    },
    {
      id: 'nt-2', gateId: 'gateB', agreementId: 'ag-gateb', vehicleTag: 'GA03AB1234', ownerId: 'suresh', fromId: 'rohan',
      message: 'Namaskar from Rohan Dessai (House 6).\nYour vehicle GA 03 AB 1234 is parked across Gate B, House 6.\nOur lane agreed: "Keep Gate B clear at all times" (at all times).\nCould you move it when you get a moment? Thank you.',
      channel: 'ping', createdAt: daysAgo(now, 2, 19),
    },
  ];
}

export function seedIncidents(now: Date): Incident[] {
  return [
    { id: 'in-1', noticeId: 'nt-1', gateId: 'gateA', vehicleTag: 'MH12EF9087', status: 'resolved', openedAt: daysAgo(now, 6, 8), resolvedAt: daysAgo(now, 6, 9), resolution: 'Fatima moved the car within the hour' },
    { id: 'in-2', noticeId: 'nt-2', gateId: 'gateB', vehicleTag: 'GA03AB1234', status: 'open', openedAt: daysAgo(now, 2, 19) },
  ];
}
