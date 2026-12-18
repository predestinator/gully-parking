import { useCallback, useEffect, useState } from 'react';
import { LaneMap } from './components/LaneMap';
import { createStore } from './data';
import type { LaneState, LaneStore, NoticeOutcome } from './data/types';
import type { Agreement, Day, Notice, NoticeChannel, Place } from '../shared/types';
import type { Action } from '../shared/agreements';
import { findConflicts } from '../shared/conflicts';
import { DAY_NAMES, toMinutes, windowLabel } from '../shared/windows';
import { prettyTag, shareLinks } from '../shared/notices';
import { LANE } from '../shared/seed';
import { COST_LINES, LANE_HOMES, estimateMonthlyUsd } from '../shared/cost';
import { when } from './format';
import './App.css';

type Tab = 'map' | 'agreements' | 'gates' | 'log' | 'cost';

const TABS: [Tab, string][] = [
  ['map', 'Lane map'],
  ['agreements', 'Agreements'],
  ['gates', 'Blocked gate'],
  ['log', 'Log'],
  ['cost', 'Running cost'],
];

const STATUS_TEXT: Record<Agreement['status'], string> = {
  proposed: 'Waiting for answer',
  countered: 'Counter offer',
  confirmed: 'Agreed by both',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
};

export default function App() {
  const [store, setStore] = useState<LaneStore | null>(null);
  const [lane, setLane] = useState<LaneState | null>(null);
  const [me, setMe] = useState('rohan');
  const [tab, setTab] = useState<Tab>('map');
  const [selected, setSelected] = useState<string | null>(null);
  const [gateForNotice, setGateForNotice] = useState<string | null>(null);
  const [draftPlace, setDraftPlace] = useState<string | null>(null);

  const reload = useCallback(async (s: LaneStore) => setLane(await s.load()), []);

  useEffect(() => {
    let off = () => {};
    createStore().then(s => {
      setStore(s);
      off = s.subscribe(() => reload(s));
      reload(s);
    });
    return () => off();
  }, [reload]);

  if (!store || !lane) return <div className="loading">Loading the lane...</div>;

  const name: Names = id => lane.neighbours.find(n => n.id === id)?.name ?? 'Unknown';
  const place: PlaceOf = id => lane.places.find(p => p.id === id);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <h1>Gully Parking</h1>
          <p>{LANE.name}, {LANE.city}</p>
        </div>
        <div className="top-right">
          <span className={'mode mode-' + store.mode} title={store.mode === 'local' ? 'No amplify_outputs.json found, so data stays in this browser' : 'Connected to the Amplify backend'}>
            {store.mode === 'local' ? 'Local demo' : 'Amplify backend'}
          </span>
          <label className="who">
            You are
            <select value={me} onChange={e => setMe(e.target.value)} aria-label="Who you are">
              {lane.neighbours.map(n => <option key={n.id} value={n.id}>{n.name}, {n.home}</option>)}
            </select>
          </label>
        </div>
      </header>

      <nav className="tabs" aria-label="Sections">
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>

      <main>
        {tab === 'map' && (
          <div className="split">
            <LaneMap places={lane.places} agreements={lane.agreements} incidents={lane.incidents} selectedId={selected} onSelect={setSelected} />
            <aside className="panel">
              {selected ? (
                <PlaceDetail
                  place={place(selected)!}
                  lane={lane}
                  me={me}
                  name={name}
                  onPropose={() => { setDraftPlace(selected); setTab('agreements'); }}
                  onNotice={() => { setGateForNotice(selected); setTab('gates'); }}
                  onAgreements={() => setTab('agreements')}
                />
              ) : (
                <LaneOverview lane={lane} onSelect={setSelected} />
              )}
            </aside>
          </div>
        )}

        {tab === 'agreements' && (
          <AgreementsView
            store={store} lane={lane} me={me} name={name} place={place}
            draftPlace={draftPlace} clearDraft={() => setDraftPlace(null)}
          />
        )}

        {tab === 'gates' && (
          <GatesView store={store} lane={lane} me={me} name={name} place={place} initialGate={gateForNotice} />
        )}

        {tab === 'log' && <LogView store={store} lane={lane} name={name} place={place} />}

        {tab === 'cost' && <CostView mode={store.mode} />}
      </main>

      <footer className="foot">
        Sample lane with sample neighbours.
        {store.reset && <button className="link" onClick={() => { store.reset!(); setSelected(null); }}>Reset demo data</button>}
      </footer>
    </div>
  );
}

function LaneOverview({ lane, onSelect }: { lane: LaneState; onSelect: (id: string) => void }) {
  const open = lane.incidents.filter(i => i.status === 'open').length;
  return (
    <>
      <h2>The lane today</h2>
      <p className="muted">Tap a pin to see its rules. P is a parking spot, G a gate, V visitor overflow.</p>
      <ul className="legend">
        <li><i className="dot st-agreed" /> Agreed rule in place</li>
        <li><i className="dot st-pending" /> Proposal waiting</li>
        <li><i className="dot st-blocked" /> Gate blocked, notice open</li>
        <li><i className="dot st-open" /> No rule yet</li>
      </ul>
      <p>{open === 0 ? 'No open gate notices.' : open + (open === 1 ? ' open gate notice.' : ' open gate notices.')}</p>
      <ul className="place-list">
        {lane.places.map(p => (
          <li key={p.id}><button className="link" onClick={() => onSelect(p.id)}>{p.name}</button></li>
        ))}
      </ul>
    </>
  );
}

type Names = (id: string | null) => string;
type PlaceOf = (id: string | null) => Place | undefined;

function AgreementCard({ a, me, name, place, onAction }: {
  a: Agreement; me: string; name: Names; place: PlaceOf; onAction?: (action: Action) => void;
}) {
  const myTurn = a.awaitingId === me;
  const party = a.proposerId === me || a.neighbourId === me;
  const lastMover = a.history[a.history.length - 1].by;
  const open = a.status === 'proposed' || a.status === 'countered';
  const [countering, setCountering] = useState(false);

  return (
    <article className={'card st-border-' + a.status} data-testid={'agreement-' + a.id}>
      <div className="card-head">
        <strong>{place(a.placeId)?.name ?? a.placeId}</strong>
        <span className={'badge b-' + a.status}>{STATUS_TEXT[a.status]}</span>
      </div>
      <p className="rule">"{a.rule}"</p>
      <p className="muted">{windowLabel(a)}. {name(a.proposerId)} and {name(a.neighbourId)}</p>
      {open && <p className="muted small">Waiting on {name(a.awaitingId)}{myTurn ? ' (you)' : ''}</p>}

      {onAction && open && party && (
        <div className="actions">
          {myTurn && <button className="primary" onClick={() => onAction({ type: 'accept', by: me })}>Accept</button>}
          {myTurn && <button onClick={() => setCountering(c => !c)}>Counter</button>}
          {myTurn && <button onClick={() => onAction({ type: 'decline', by: me })}>Decline</button>}
          {lastMover === me && <button onClick={() => onAction({ type: 'withdraw', by: me })}>Withdraw</button>}
        </div>
      )}
      {countering && onAction && (
        <CounterForm a={a} onSend={(rule, days, start, end) => { onAction({ type: 'counter', by: me, rule, days, start, end }); setCountering(false); }} />
      )}

      <details className="history">
        <summary>History ({a.history.length})</summary>
        <ol>
          {a.history.map((h, i) => (
            <li key={i}>{when(h.at)}: {h.by === 'system' ? 'Expired' : name(h.by) + ' ' + verb(h.action)}{h.note ? '. ' + h.note : ''}</li>
          ))}
        </ol>
      </details>
    </article>
  );
}

function verb(action: string) {
  const verbs: Record<string, string> = { propose: 'proposed', accept: 'accepted', counter: 'countered', decline: 'declined', withdraw: 'withdrew' };
  return verbs[action] ?? action;
}

function DayPicker({ days, setDays }: { days: Day[]; setDays: (d: Day[]) => void }) {
  return (
    <div className="days">
      {DAY_NAMES.map((d, i) => (
        <button type="button" key={d} className={days.includes(i as Day) ? 'on' : ''}
          onClick={() => setDays(days.includes(i as Day) ? days.filter(x => x !== i) : [...days, i as Day])}>{d}</button>
      ))}
      <button type="button" className="link" onClick={() => setDays([1, 2, 3, 4, 5])}>Weekdays</button>
      <button type="button" className="link" onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}>Every day</button>
    </div>
  );
}

function minutesToInput(m: number) {
  return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

function endMinutes(v: string) {
  const m = toMinutes(v);
  return m === 0 ? 1440 : m;
}

function CounterForm({ a, onSend }: { a: Agreement; onSend: (rule: string, days: Day[], start: number, end: number) => void }) {
  const [rule, setRule] = useState(a.rule);
  const [days, setDays] = useState<Day[]>(a.days);
  const [start, setStart] = useState(minutesToInput(a.start));
  const [end, setEnd] = useState(minutesToInput(a.end));
  return (
    <form className="counter" onSubmit={e => { e.preventDefault(); onSend(rule, days, toMinutes(start), endMinutes(end)); }}>
      <input value={rule} onChange={e => setRule(e.target.value)} aria-label="Counter rule" />
      <DayPicker days={days} setDays={setDays} />
      <div className="row">
        <label>From <input type="time" value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>To <input type="time" value={end} onChange={e => setEnd(e.target.value)} /></label>
      </div>
      <button className="primary" type="submit">Send counter</button>
    </form>
  );
}

function PlaceDetail({ place, lane, me, name, onPropose, onNotice, onAgreements }: {
  place: Place; lane: LaneState; me: string; name: Names;
  onPropose: () => void; onNotice: () => void; onAgreements: () => void;
}) {
  const closed = ['declined', 'withdrawn', 'expired'];
  const rules = lane.agreements.filter(a => a.placeId === place.id && !closed.includes(a.status));
  const incidents = lane.incidents.filter(i => i.gateId === place.id);
  const placeOf: PlaceOf = id => lane.places.find(p => p.id === id);
  return (
    <>
      <h2>{place.name}</h2>
      <p className="muted">{place.note}. Kept by {name(place.keeperId)}.</p>
      <h3>Rules here</h3>
      {rules.length === 0 && <p className="muted">No rule agreed yet.</p>}
      {rules.map(a => <AgreementCard key={a.id} a={a} me={me} name={name} place={placeOf} />)}
      {place.kind === 'gate' && incidents.length > 0 && (
        <p className="muted small">{incidents.length} notice{incidents.length > 1 ? 's' : ''} logged for this gate, {incidents.filter(i => i.status === 'open').length} open.</p>
      )}
      <div className="actions">
        <button className="primary" onClick={onPropose}>Propose a rule here</button>
        {place.kind === 'gate' && <button onClick={onNotice}>Gate is blocked</button>}
        <button className="link" onClick={onAgreements}>All agreements</button>
      </div>
    </>
  );
}

function AgreementsView({ store, lane, me, name, place, draftPlace, clearDraft }: {
  store: LaneStore; lane: LaneState; me: string; name: Names; place: PlaceOf; draftPlace: string | null; clearDraft: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'mine' | 'all'>('all');

  const act = async (id: string, action: Action) => {
    setError(null);
    try {
      await store.respond(id, action);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const list = lane.agreements.filter(a => filter === 'all' || a.proposerId === me || a.neighbourId === me);
  const waiting = lane.agreements.filter(a => a.awaitingId === me).length;

  return (
    <div className="split even">
      <section>
        <ProposeForm store={store} lane={lane} me={me} draftPlace={draftPlace} clearDraft={clearDraft} />
      </section>
      <section>
        <div className="card-head">
          <h2>Agreements</h2>
          <div className="seg">
            <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Whole lane</button>
            <button className={filter === 'mine' ? 'on' : ''} onClick={() => setFilter('mine')}>Mine</button>
          </div>
        </div>
        {waiting > 0 && <p className="callout">{waiting} waiting on your answer.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {list.map(a => <AgreementCard key={a.id} a={a} me={me} name={name} place={place} onAction={action => act(a.id, action)} />)}
      </section>
    </div>
  );
}

function ProposeForm({ store, lane, me, draftPlace, clearDraft }: {
  store: LaneStore; lane: LaneState; me: string; draftPlace: string | null; clearDraft: () => void;
}) {
  const [placeId, setPlaceId] = useState(draftPlace ?? 'spot1');
  const keeper = lane.places.find(p => p.id === (draftPlace ?? 'spot1'))!.keeperId;
  const [neighbourId, setNeighbourId] = useState(keeper === me ? lane.neighbours.find(n => n.id !== me)!.id : keeper);
  const [rule, setRule] = useState('');
  const [days, setDays] = useState<Day[]>([1, 2, 3, 4, 5]);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('19:00');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const [seenDraft, setSeenDraft] = useState(draftPlace);
  if (draftPlace !== seenDraft) {
    setSeenDraft(draftPlace);
    if (draftPlace) setPlaceId(draftPlace);
  }

  const window = { days, start: toMinutes(start), end: endMinutes(end) };
  const clashes = days.length ? findConflicts({ placeId, ...window }, lane.agreements, new Date()) : [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDone(null);
    try {
      const a = await store.propose({ placeId, proposerId: me, neighbourId, rule, ...window });
      const other = lane.neighbours.find(n => n.id === a.neighbourId)!.name;
      setDone('Sent to ' + other + '. Switch "You are" to ' + other.split(' ')[0] + ' to answer it.');
      setRule('');
      setDays([]);
      clearDraft();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Propose a parking rule</h2>
      <label>Place
        <select value={placeId} onChange={e => setPlaceId(e.target.value)}>
          {lane.places.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label>Agree with
        <select value={neighbourId} onChange={e => setNeighbourId(e.target.value)}>
          {lane.neighbours.filter(n => n.id !== me).map(n => <option key={n.id} value={n.id}>{n.name}, {n.home}</option>)}
        </select>
      </label>
      <label>The rule, in one line
        <input value={rule} onChange={e => setRule(e.target.value)} placeholder="Spot 1 is Meera's on weekday mornings" required />
      </label>
      <DayPicker days={days} setDays={setDays} />
      <div className="row">
        <label>From <input type="time" value={start} onChange={e => setStart(e.target.value)} required /></label>
        <label>To <input type="time" value={end} onChange={e => setEnd(e.target.value)} required /></label>
      </div>
      <p className="muted small">{days.length && start && end ? windowLabel(window) : 'Pick at least one day.'}</p>
      {clashes.length > 0 && (
        <p className="warn">Overlaps "{clashes[0].rule}" ({windowLabel(clashes[0])}). Pick other hours or another place.</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="ok" role="status">{done}</p>}
      <button className="primary" type="submit" disabled={clashes.length > 0}>Send proposal</button>
    </form>
  );
}

function GatesView({ store, lane, me, name, place, initialGate }: {
  store: LaneStore; lane: LaneState; me: string; name: Names; place: PlaceOf; initialGate: string | null;
}) {
  const gates = lane.places.filter(p => p.kind === 'gate');
  const [gateId, setGateId] = useState(initialGate && gates.some(g => g.id === initialGate) ? initialGate : gates[0].id);
  const [tag, setTag] = useState('');
  const [result, setResult] = useState<NoticeOutcome | null>(null);
  const [sent, setSent] = useState<Notice | null>(null);
  const [copied, setCopied] = useState(false);

  const flat = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const match = lane.vehicles.find(v => flat(v.tag) === flat(tag));

  const send = async (channel: NoticeChannel) => {
    setCopied(false);
    const out = await store.sendNotice({ gateId, vehicleTag: tag, fromId: me, channel });
    setResult(out);
    if (out.ok) setSent(out.notice);
  };

  const owner = sent?.ownerId ? lane.neighbours.find(n => n.id === sent.ownerId) : undefined;
  const links = sent ? shareLinks(sent.message, owner?.phone) : null;

  return (
    <div className="split even">
      <section className="card form">
        <h2>A gate is blocked</h2>
        <p className="muted">Send the notice both sides already agreed on. It quotes the rule, so nobody has to argue about it.</p>
        <label>Which gate
          <select value={gateId} onChange={e => { setGateId(e.target.value); setResult(null); setSent(null); }}>
            {gates.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label>Number plate
          <input value={tag} onChange={e => setTag(e.target.value)} placeholder="GA 03 AB 1234" list="plates" />
          <datalist id="plates">{lane.vehicles.map(v => <option key={v.tag} value={prettyTag(v.tag)}>{v.label}, {name(v.ownerId)}</option>)}</datalist>
        </label>
        {match && <p className="muted small">{match.label}, registered to {name(match.ownerId)}.</p>}
        <div className="actions">
          <button className="primary" onClick={() => send('ping')} disabled={!tag.trim()}>Prepare notice</button>
        </div>
        {result && !result.ok && <p className="error" role="alert">{result.reason}</p>}
      </section>

      <section>
        {sent && links ? (
          <div className="card notice" data-testid="notice-preview">
            <h3>Notice ready</h3>
            <pre>{sent.message}</pre>
            <div className="actions">
              <a className="btn primary" href={links.whatsapp} target="_blank" rel="noreferrer">Send on WhatsApp</a>
              <a className="btn" href={links.sms}>Send by SMS</a>
              <button onClick={() => { navigator.clipboard?.writeText(sent.message); setCopied(true); }}>Copy text</button>
            </div>
            {copied && <p className="ok small">Copied.</p>}
            <p className="muted small">Logged {when(sent.createdAt)} by {name(sent.fromId)} for {place(sent.gateId)?.name}. {owner ? 'Goes to ' + owner.name + '.' : 'Plate not on the lane list, so share it yourself.'}</p>
          </div>
        ) : (
          <div className="card">
            <h3>Recent notices</h3>
            {lane.notices.slice(0, 4).map(n => (
              <p key={n.id} className="small"><strong>{prettyTag(n.vehicleTag)}</strong> at {place(n.gateId)?.name}, {when(n.createdAt)}, from {name(n.fromId)}</p>
            ))}
            <p className="muted small">Limits: one notice per vehicle per gate every 2 hours, 3 per vehicle a day, 8 per sender a day.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function LogView({ store, lane, name, place }: { store: LaneStore; lane: LaneState; name: Names; place: PlaceOf }) {
  const repeat = new Map<string, number>();
  for (const i of lane.incidents) repeat.set(i.vehicleTag, (repeat.get(i.vehicleTag) ?? 0) + 1);

  return (
    <section>
      <h2>Incident and resolution log</h2>
      <p className="muted">Every notice is logged. A vehicle that blocks gates often shows a count here, so the lane can talk about it calmly.</p>
      <table className="log">
        <thead><tr><th>When</th><th>Gate</th><th>Vehicle</th><th>From</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {lane.incidents.map(i => {
            const n = lane.notices.find(x => x.id === i.noticeId);
            return (
              <tr key={i.id}>
                <td>{when(i.openedAt)}</td>
                <td>{place(i.gateId)?.name}</td>
                <td>{prettyTag(i.vehicleTag)}{n?.ownerId ? <span className="muted small"> ({name(n.ownerId)})</span> : null}
                  {(repeat.get(i.vehicleTag) ?? 0) > 1 && <span className="badge b-countered"> {repeat.get(i.vehicleTag)} times</span>}</td>
                <td>{n ? name(n.fromId) : ''}</td>
                <td>{i.status === 'open' ? 'Open' : 'Resolved' + (i.resolution ? ': ' + i.resolution : '')}</td>
                <td>{i.status === 'open' && <button onClick={() => store.resolveIncident(i.id, 'Vehicle moved')}>Mark resolved</button>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function CostView({ mode }: { mode: string }) {
  const fmt = (n: number) => n.toLocaleString('en-IN');
  return (
    <section>
      <h2>What it costs a {LANE_HOMES}-home lane</h2>
      <p className="muted">Usage assumes each home signs in twice, checks the map daily and sends a few notices a month. Currently running in {mode === 'local' ? 'local demo mode' : 'Amplify mode'}.</p>
      <table className="log">
        <thead><tr><th>Service</th><th>Used for</th><th>Lane per month</th><th>Free tier</th><th>Cost</th></tr></thead>
        <tbody>
          {COST_LINES.map(l => (
            <tr key={l.service + l.unit}>
              <td>{l.service}</td>
              <td>{l.usedFor}</td>
              <td>{fmt(l.monthlyUsage)} {l.unit}</td>
              <td>{fmt(l.freeAllowance)} {l.freeTerm}</td>
              <td>{l.monthlyUsage <= l.freeAllowance ? '$0' : 'over free tier'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="total">Estimated monthly bill on the free tier: <strong>{'$' + estimateMonthlyUsd().toFixed(2)}</strong></p>
      <p className="muted small">Map tiles come from OpenStreetMap and are free with attribution. After the 12-month free tier ends, the same usage stays well under $1 a month.</p>

      <h3>Backend on AWS Amplify Gen 2</h3>
      <ul className="files">
        <li><code>amplify/auth/resource.ts</code>: Cognito email sign-in for neighbours</li>
        <li><code>amplify/data/resource.ts</code>: AppSync and DynamoDB models for neighbours, places, vehicles, agreements, notices and incidents, plus the <code>sendBlockedGateNotice</code> mutation</li>
        <li><code>amplify/functions/notify-blocked-gate/resource.ts</code>: Lambda that checks the agreed rule and the rate limits before a notice is saved</li>
        <li><code>amplify/backend.ts</code>: wires auth, data and the function together</li>
      </ul>
    </section>
  );
}
