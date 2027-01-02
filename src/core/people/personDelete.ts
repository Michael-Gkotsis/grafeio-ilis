// «Διαγραφή…» of a soldier or a cadre member: he leaves the app, but his past duties keep his name.
//
// Purpose: `dropPerson` (the new state without him and what changed, for the command and for the confirmation dialog),
//   `deleteImpact`, `nextPersonId` (a new soldier never gets the number of a deleted one) and `goneWithDuty` (deleted
//   people with duties in the month on screen, for the «Έλεγχος υπηρεσιών»).
// Does NOT: put him «Εκτός δύναμης» (no line in «2. ΔΙΑΓΡΑΦΕΣ» of the «ΗΚΑΙ»), or release held items: a person with held
//   items or a vehicle he drives is blocked until the office releases them.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: ported from main #429 (@decision Michael 1/12, E8 = A). Duties up to and including today stay with his name
//   (posts, «Έλεγχος υπηρεσιών», fairness of the others); every other reference goes. The record moves to
//   `AppState.gone` (kv «gone») only for the name in old duties and so his number is never given again
//   (soldier: max + 1 over people + gone, in the desk's block; cadre seat: min − 1 over cadreList + gone). He is hidden everywhere else.
//   «Μετρά για 1» (dutyOnce, main #414): the answers of the next days go. «Υπηρεσίες με το χέρι» (dutyHand, main
//   #420): the months after this one go; the running month stays (it has past days too).
// Covering test: test/person-delete.test.ts.
import { nextInBlock } from '../lib/idBlock';
import { withoutMen } from '../duty/wishes';
import { heldBy, itemsTxt, registry, sameHolder } from '../assets/assets';
import { cadreSeat, personMap } from '../duty/indexes';
import type { ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { Person } from '../model/person';
import type { Note } from '../model/records';
import type { AppState } from '../model/state';
import { rankTxt } from './ranks';

/** Who to delete: a soldier by his id, or a cadre member by his record id. */
export type DelRef = { pid: number } | { cid: string };

/** What a delete keeps and removes (the counts the confirmation dialog shows). */
export interface DeleteImpact {
  /** Rank and surname, as in the dialog title and the audit text. */
  name: string;
  /** Kept: duties up to and including today (posts and duties without a post). */
  stay: { duties: number };
  /** Removed. `fixed` = the post keys where he was the permanent person. */
  go: {
    duties: number;
    statuses: number;
    requests: number;
    skips: number;
    caps: number;
    fixed: string[];
    notes: number;
    imer: number;
    hand: number;
    once: number;
    extra: number;
  };
  /** Not empty while he holds items or drives a vehicle: «ξεχρέωσέ τα πρώτα». */
  blocked: string;
}

/**
 * The id of the next new soldier: one more than the biggest id, the deleted ones included.
 * @param block the block of this desk (core/org/desks.ts `idBlockOf`; 0 = main desk): only the numbers of that block are
 *   looked at, so two desks never give one number before they exchange. Missing = an office with no desks.
 * @see test/person-delete.test.ts, test/desk-person-numbers.test.ts
 */
export const nextPersonId = (s: Pick<AppState, 'people' | 'gone'>, block?: number): number => {
  const ids = [...s.people, ...(s.gone || [])].map((p) => p.id);
  if (block === undefined) return Math.max(0, ...ids) + 1;
  return nextInBlock(ids, block);
};

/**
 * The deleted people who have duties in the period on screen: they appear in the «Έλεγχος υπηρεσιών» (list, grid,
 * Excel) with their name.
 * @param has true when the seat number has a duty in the period
 */
export const goneWithDuty = (s: Pick<AppState, 'gone'>, has: (pid: number) => boolean): Person[] =>
  (s.gone || []).filter((p) => has(p.id));

type Who = { pid: number | null; cid: string | null; name: string; cadre?: Cadre; person?: Person };
type Impact = DeleteImpact;

const without = <T>(o: Record<string, T>, k: string): Record<string, T> => {
  const { [k]: _drop, ...rest } = o;
  return rest;
};

/** The soldier or the cadre member and his seat number (`pid` null = the member has no seat yet). */
function resolve(s: AppState, ref: DelRef): Who {
  if ('cid' in ref) {
    const c = s.cadreList.find((x) => x.id === ref.cid);
    if (!c) throw new Error('Δεν βρέθηκε το στέλεχος');
    return {
      pid: c.pid ?? null,
      cid: c.id,
      name: rankTxt(c) + ' ' + c.last + (c.first ? ' ' + c.first : ''),
      cadre: c,
    };
  }
  const p = personMap(s.people).get(ref.pid);
  if (!p) throw new Error('Δεν βρέθηκε το άτομο');
  return { pid: p.id, cid: null, name: rankTxt(p) + ' ' + p.last + (p.first ? ' ' + p.first : ''), person: p };
}

/** Why he cannot be deleted: held items or a vehicle he drives would stay on an unknown person. */
function heldBlock(s: AppState, w: Who): string {
  const h = w.cid != null ? ({ k: 'cadre', cid: w.cid } as const) : ({ k: 'person', pid: w.pid! } as const);
  const rows = registry(s);
  const held = heldBy(rows, h);
  const drives = rows.filter((r) => !r.a.gone && r.a.driver && sameHolder(r.a.driver, h));
  if (!held.length && !drives.length) return '';
  return (
    'Έχει ' +
    [held.length && 'χρεωμένα: ' + itemsTxt(held), drives.length && 'οδηγός σε: ' + itemsTxt(drives)]
      .filter(Boolean)
      .join(' · ') +
    '. Ξεχρέωσέ τα πρώτα από τον Οπλισμό ή το Μητρώο.'
  );
}

/** Posts and duties without a post: future ones go (the posts stay empty), past ones (up to today) stay. */
function dropDuties(s: AppState, pid: number, today: ISODate, im: Impact): AppState {
  let guards = s.guards;
  for (const d of Object.keys(s.guards)) {
    const g = s.guards[d];
    const ks = Object.keys(g || {}).filter((k) => g[k] === pid);
    if (!ks.length) continue;
    if (d <= today) {
      im.stay.duties += ks.length;
      continue;
    }
    im.go.duties += ks.length;
    const n = { ...g };
    for (const k of ks) delete n[k];
    guards = { ...guards, [d]: n };
  }
  let dutyLog = s.dutyLog;
  for (const d of Object.keys(s.dutyLog || {})) {
    const l = s.dutyLog[d] || [];
    const mine = l.filter((e) => e.pid === pid).length;
    if (!mine) continue;
    if (d <= today) {
      im.stay.duties += mine;
      continue;
    }
    im.go.duties += mine;
    const rest = l.filter((e) => e.pid !== pid);
    dutyLog = rest.length ? { ...dutyLog, [d]: rest } : without(dutyLog, d);
  }
  return { ...s, guards, dutyLog };
}

/** «Δεν κάνει», earlier duties without a date, statuses, requests, return corrections. */
function dropRecords(s: AppState, pid: number, w: Who, im: Impact): AppState {
  let st = s;
  if (s.caps[pid]) {
    im.go.caps = Object.keys(s.caps[pid] || {}).length || 1;
    st = { ...st, caps: without(st.caps, String(pid)) };
  }
  if (s.baseline[pid]) st = { ...st, baseline: without(st.baseline, String(pid)) };
  im.go.statuses = s.statuses.filter((x) => x.pid === pid).length;
  if (im.go.statuses) st = { ...st, statuses: st.statuses.filter((x) => x.pid !== pid) };
  im.go.requests = s.requests.filter((x) => x.pid === pid).length;
  if (im.go.requests) st = { ...st, requests: st.requests.filter((x) => x.pid !== pid) };
  if (s.backFix?.some((x) => x.pid === pid)) st = { ...st, backFix: s.backFix.filter((x) => x.pid !== pid) };
  im.go.skips = (w.person?.skips || []).length;
  return withoutMen(st, new Set([pid]));
}

/** Hand cells of the prevented calendar and remarks of outs: all days (nobody sees them any more). */
function dropDayCells(s: AppState, pid: number, im: Impact): AppState {
  let st = s;
  for (const k of ['imer', 'outNotes'] as const) {
    const m = s[k];
    if (!m) continue;
    let out = m;
    for (const d of Object.keys(m)) {
      if (!m[d] || m[d][pid] === undefined) continue;
      if (k === 'imer') im.go.imer++;
      const row = without(m[d], String(pid));
      out = Object.keys(row).length ? { ...out, [d]: row } : without(out, d);
    }
    if (out !== m) st = { ...st, [k]: out };
  }
  // «Μένει» of the automatic exit holders (core/outs/autoOut.ts): all days, as the remarks of the outs
  if (s.outStay) {
    let stay = s.outStay;
    for (const d of Object.keys(stay))
      if (stay[d]?.includes(pid)) {
        const rest = stay[d].filter((x) => x !== pid);
        stay = rest.length ? { ...stay, [d]: rest } : without(stay, d);
      }
    if (stay !== s.outStay) st = { ...st, outStay: stay };
  }
  return st;
}

/** The posts where he is the permanent person (Λ/Υ, Δ/Υ, a seat). */
function dropFixed(s: AppState, pid: number, im: Impact): AppState {
  const fixed = s.settings.fixed || {};
  const keys = Object.keys(fixed).filter((k) => fixed[k] === pid);
  if (!keys.length) return s;
  im.go.fixed = keys;
  const rest = Object.fromEntries(Object.entries(fixed).filter(([, v]) => v !== pid));
  return { ...s, settings: { ...s.settings, fixed: rest } };
}

/** «Υπηρεσίες με το χέρι» of the next months; the running month stays (it has past days too). */
function dropHand(s: AppState, pid: number, today: ISODate, im: Impact): AppState {
  if (!s.dutyHand) return s;
  const ym = today.slice(0, 7);
  let hand = s.dutyHand;
  for (const m of Object.keys(hand)) {
    if (m <= ym || !hand[m]?.[pid]) continue;
    im.go.hand++;
    const row = without(hand[m], String(pid));
    hand = Object.keys(row).length ? { ...hand, [m]: row } : without(hand, m);
  }
  return hand === s.dutyHand ? s : { ...s, dutyHand: hand };
}

/** «Μετρά για 1»: the answers of the next days (soldier: String(pid), cadre member: 'c:' + id); past days stay. */
function dropOnce(s: AppState, w: Who, today: ISODate, im: Impact): AppState {
  if (!s.dutyOnce) return s;
  const key = w.cid != null ? 'c:' + w.cid : String(w.pid);
  let once = s.dutyOnce;
  for (const d of Object.keys(once)) {
    if (d <= today || !once[d]?.includes(key)) continue;
    im.go.once++;
    const rest = once[d].filter((x) => x !== key);
    once = rest.length ? { ...once, [d]: rest } : without(once, d);
  }
  return once === s.dutyOnce ? s : { ...s, dutyOnce: once };
}

/** Notes: the link goes, the note stays as written. */
function dropNoteLinks(s: AppState, w: Who, im: Impact): AppState {
  if (!s.notes?.length) return s;
  const { pid, cid } = w;
  const links = (n: Note) =>
    cid != null ? (n.cids || []).includes(cid) : (n.pids || []).includes(pid!) || n.pid === pid;
  const hit = s.notes.filter(links);
  im.go.notes = hit.length;
  if (!hit.length) return s;
  const unlink = (n: Note): Note => {
    if (!links(n)) return n;
    const { pid: _p, cid: _c, ...rest } = n;
    return cid != null
      ? { ...rest, cids: (n.cids || []).filter((x) => x !== cid) }
      : { ...rest, pids: (n.pids || []).filter((x) => x !== pid), ...(n.cid ? { cid: n.cid } : {}) };
  };
  return { ...s, notes: s.notes.map(unlink) };
}

/** As before #429: the member's statuses, leave grants, «δεν θέλει», duty schedule and duty data. */
function dropCadre(s: AppState, cid: string, im: Impact): AppState {
  const mine = <T extends { cid: string }>(l?: T[]) => (l || []).filter((g) => g.cid === cid).length;
  im.go.statuses = mine(s.cadreAbs);
  im.go.extra = mine(s.cadreGrants) + mine(s.cadreNoDuty) + mine(s.cadreDuties);
  return {
    ...s,
    cadreList: s.cadreList.filter((y) => y.id !== cid),
    cadreAbs: s.cadreAbs.filter((a) => a.cid !== cid),
    ...(s.cadreGrants?.some((g) => g.cid === cid) ? { cadreGrants: s.cadreGrants.filter((g) => g.cid !== cid) } : {}),
    ...(s.cadreNoDuty?.some((g) => g.cid === cid) ? { cadreNoDuty: s.cadreNoDuty.filter((g) => g.cid !== cid) } : {}),
    ...(s.cadreDuties?.some((g) => g.cid === cid) ? { cadreDuties: s.cadreDuties.filter((g) => g.cid !== cid) } : {}),
    ...(s.cadreDutyOf?.[cid] ? { cadreDutyOf: without(s.cadreDutyOf, cid) } : {}),
  };
}

/** The record in `gone`: a soldier with only what the names need; a cadre member with a seat, as a seat person. */
function tombOf(w: Who, today: ISODate): Person | null {
  let tomb: Person | null = null;
  if (w.person) {
    const p = w.person;
    tomb = {
      id: p.id,
      rank: p.rank,
      ...(p.origin ? { origin: p.origin } : {}),
      spec: p.spec,
      last: p.last,
      first: p.first,
      father: p.father,
      asm: p.asm,
      phone: '',
      room: null,
      si: '',
      post: null,
      role: null,
      essos: '',
      attached: false,
      active: false,
      notes: '',
      deleted: today,
    };
  } else if (w.cadre && w.cadre.pid != null) {
    const seat = cadreSeat(w.cadre);
    tomb = {
      ...seat,
      weapon: undefined,
      wtype: undefined,
      rack: undefined,
      wpos: undefined,
      active: false,
      deleted: today,
    };
  }
  if (!tomb) return null;
  // the record is saved as JSON: drop the empty keys, as main does
  return Object.fromEntries(Object.entries(tomb).filter(([, v]) => v !== undefined)) as unknown as Person;
}

/**
 * The new state without the person and what changed. The same code gives the confirmation dialog and the command.
 * @param today duties up to and including this day stay; later ones go
 * @returns `tomb` = the record added to `gone` (null for a cadre member without a seat)
 * @see test/person-delete.test.ts
 */
export function dropPerson(
  s: AppState,
  ref: DelRef,
  today: ISODate,
): { state: AppState; impact: DeleteImpact; tomb: Person | null } {
  const w = resolve(s, ref);
  const { pid, cid } = w;
  const im: Impact = {
    name: w.name,
    stay: { duties: 0 },
    go: {
      duties: 0,
      statuses: 0,
      requests: 0,
      skips: 0,
      caps: 0,
      fixed: [],
      notes: 0,
      imer: 0,
      hand: 0,
      once: 0,
      extra: 0,
    },
    blocked: heldBlock(s, w),
  };
  let st = s;
  if (pid != null) {
    st = dropDuties(st, pid, today, im);
    st = dropRecords(st, pid, w, im);
    st = dropDayCells(st, pid, im);
    st = dropFixed(st, pid, im);
    st = dropHand(st, pid, today, im);
  }
  st = dropOnce(st, w, today, im);
  st = dropNoteLinks(st, w, im);
  st = cid != null ? dropCadre(st, cid, im) : { ...st, people: s.people.filter((p) => p.id !== pid) };
  const tomb = tombOf(w, today);
  if (tomb) st = { ...st, gone: [...(s.gone || []), tomb] };
  return { state: st, impact: im, tomb };
}

/** What a delete would keep and remove, for the confirmation dialog (nothing is changed). */
export const deleteImpact = (s: AppState, ref: DelRef, today: ISODate): DeleteImpact =>
  dropPerson(s, ref, today).impact;
