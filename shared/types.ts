export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export type Neighbour = {
  id: string;
  name: string;
  home: string;
  phone?: string;
};

export type PlaceKind = 'spot' | 'gate' | 'overflow';

export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  lat: number;
  lng: number;
  note: string;
  keeperId: string;
};

// days lists the days a window starts on. end <= start means it runs past midnight.
export type TimeWindow = {
  days: Day[];
  start: number; // minutes from midnight
  end: number;
};

export type AgreementStatus = 'proposed' | 'countered' | 'confirmed' | 'declined' | 'withdrawn' | 'expired';

export type AgreementEvent = {
  at: string;
  by: string;
  action: 'propose' | 'accept' | 'counter' | 'decline' | 'withdraw' | 'expire';
  note?: string;
};

export type Agreement = TimeWindow & {
  id: string;
  placeId: string;
  proposerId: string;
  neighbourId: string;
  rule: string;
  status: AgreementStatus;
  awaitingId: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  history: AgreementEvent[];
};

export type NoticeChannel = 'whatsapp' | 'sms' | 'copy' | 'ping';

export type Notice = {
  id: string;
  gateId: string;
  agreementId: string | null;
  vehicleTag: string;
  ownerId: string | null;
  fromId: string;
  message: string;
  channel: NoticeChannel;
  createdAt: string;
};

export type Incident = {
  id: string;
  noticeId: string;
  gateId: string;
  vehicleTag: string;
  status: 'open' | 'resolved';
  openedAt: string;
  resolvedAt?: string;
  resolution?: string;
};

export type Vehicle = {
  tag: string;
  ownerId: string;
  label: string;
};
