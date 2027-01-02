// People, cadre seats and the duty pool: the per-object indexes the rules read people through.
//
// Purpose: `personMap` (id to person), `activePeople`, `isEpop` / `hkRankOf` (who counts as an ΕΠΟΠ/ΟΒΑ soldier),
//   `dutyPool` (who the auto-fill may use), and the cadre seat helpers (`cadreSeat`, `cadreOf`, `cadreSeats`,
//   `seatPeople`, `pickPeople`, `seatMap`, `cadreAbsOn`).
// Does NOT: decide who may stand a duty (dutyCheck.ts) or read statuses (statuses.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core; the lowest layer of the duty
//   rules.
// Why: Every index is a WeakMap keyed by the array it was built from, so each cache has exactly one instance, here.
//   `personMap` also calls `noteNamesakes`: the people index must keep the namesake set right for any caller, including
//   the worker (see src/core/ambient.ts).
// Covering tests: test/rules.test.ts, test/epop.test.ts, test/cadre-duty.test.ts, test/golden-outputs.test.ts.
import { soldierOn } from '../people/strengthDay';
import type { ISODate } from '../lib/dates';
import { nextInBlock } from '../lib/idBlock';
import type { Cadre, CadreAbs, CadreDuty } from '../model/cadreRecord';
import type { UserLists } from '../model/lists';
import { noteNamesakes, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { HK_COL_KEY, hkClaimOf, hkColsOf, hkOfRank, hkRowsOf } from '../people/hkRows';
import { isEpopOrigin, originRow } from '../people/ranks';
import { liveCadreAbs } from '../people/reprimand';

// People index by id, cached per `people` array (cache per object).
const peopleIdx = new WeakMap<Person[], Map<number, Person>>();

/**
 * Map from person id to person, cached per `people` array (commands always build a new array, they never change one).
 * Also refreshes the namesake set that `fullName` / `shortName` read.
 */
export function personMap(people: Person[]): Map<number, Person> {
  // stays here on purpose: the namesake set must be right for any caller, including the worker (see
  // src/core/ambient.ts)
  noteNamesakes(people);
  let m = peopleIdx.get(people);
  if (!m) {
    m = new Map(people.map((p) => [p.id, p]));
    peopleIdx.set(people, m);
  }
  return m;
}

/** The people who are in strength (`active`). */
export const activePeople = (s: AppState) => s.people.filter((p) => p.active);

/**
 * The soldiers in the strength on day `d` (arrived and not gone, whatever `active` says now). For every number or list
 * of ONE day.
 * @decision Michael 4/12 (Q4)
 * @see test/arrival-date.test.ts, test/strength-day.test.ts
 */
export const strengthOn = (s: AppState, d: ISODate) => s.people.filter((p) => soldierOn(s, p, d));

/**
 * The ΗΚΑΙ rows of the ΕΠΟΠ and ΟΒΑ soldiers.
 * ΕΠΟΠ and ΟΒΑ soldiers count like cadre (statuses, exemption by hand) but do a few duties per month (limit
 * `monthMax`), by hand only, never from the auto-fill. They are usually in the Στελέχη: a cadre member who has a limit
 * gets a seat number (`Cadre.pid`, negative) and enters the posts as a person (`cadreSeat`). If an ΕΠΟΠ is in the
 * Δυναμολόγιο (from Excel), the same applies to whoever has the origin ΕΠΟΠ or ΟΒΑ (or, in old data, ΕΠΟΠ/ΟΒΑ inside
 * the rank), or an own rank that the ΗΚΑΙ puts in the row «ΕΠΟΠ/ΟΒΑ Στρατιώτης».
 * @decision Michael 21/10: ΕΠΟΠ/ΟΒΑ do a limited number of duties per month, by hand only.
 */
export const EPOP_ROWS = ['ΕΠΟΠ Στρατιώτης', 'ΟΒΑ Στρατιώτης'];

/**
 * The ΗΚΑΙ row of a rank (and origin): first what the user set in the Λίστες for an own rank, otherwise from the name.
 * An ΕΠΟΠ/ΟΒΑ soldier goes to their own row, the ΕΠΟΠ ΛΧΙΑΣ to the Λοχίες.
 */
export function hkRankOf(rank: string, lists?: UserLists, origin?: string): string {
  const claim = hkClaimOf(lists, rank, origin, 'nco');
  if (claim) return claim;
  const own = hkOfRank(lists, 'soldierRanks', rank);
  if (own && hkRowsOf(lists).nco.includes(own)) return own;
  const r = rank.toUpperCase().replace(/\./g, '');
  // @decision Michael 22/12: a ΔΕΑ and an ΑΝΘΣΤΗΣ are not οπλίτες (ΠΔ 130/1984, art. 7), also when entered as a soldier
  if (/ΔΕΑ/.test(r)) return hkClaimOf(lists, rank, origin, 'off') || 'ΔΕΑ';
  if (/ΑΝΘΣΤ|ΑΝΘΥΠΑΣΠ/.test(r)) return hkClaimOf(lists, rank, origin, 'off') || 'Ανθυπασπιστές';
  if (/ΑΡΧΙΛΧ|ΑΡΧΙΛΟΧ|ΑΛΧΙΑΣ/.test(r)) return 'Αρχιλοχίες';
  if (/ΕΠΙΛΧ|ΕΠΙΛΟΧ|ΕΠΛΧΙΑΣ|ΕΠΧΙΑΣ/.test(r)) return 'Επιλοχίες';
  if (/ΛΧΙΑΣ|ΛΟΧΙΑΣ/.test(r)) return 'Λοχίες';
  if (/ΔΝΕΑΣ|ΔΕΚΑΝ/.test(r)) return 'Δεκανείς';
  if (/ΕΠΟΠ/.test(r)) return 'ΕΠΟΠ Στρατιώτης';
  if (/ΟΒΑ/.test(r)) return 'ΟΒΑ Στρατιώτης';
  return originRow(origin) || 'Στρατιώτες';
}

/**
 * True for an ΕΠΟΠ/ΟΒΑ soldier: by origin, by «ΕΠΟΠ» / «ΟΒΑ» inside the rank, or by an own rank that the ΗΚΑΙ puts in
 * one of `EPOP_ROWS`.
 */
export const isEpop = (p: Pick<Person, 'rank' | 'origin'>, lists?: UserLists) =>
  isEpopOrigin(p.origin) ||
  /(^|[^Α-Ω])(ΕΠΟΠ|ΟΒΑ)([^Α-Ω]|$)/.test((p.rank || '').toUpperCase().replace(/\./g, '')) ||
  EPOP_ROWS.includes(hkRankOf(p.rank || '', lists, p.origin));

const poolIdx = new WeakMap<Person[], { lists?: UserLists; out: Person[] }>();

/**
 * The people who enter the auto-fill and the fairness order: everybody in strength except the ΕΠΟΠ/ΟΒΑ. Cached per
 * people array and Λίστες.
 */
export function dutyPool(s: AppState): Person[] {
  const c = poolIdx.get(s.people);
  if (c && c.lists === s.settings.lists) return c.out;
  const out = s.people.filter((p) => p.active && !isEpop(p, s.settings.lists));
  poolIdx.set(s.people, { lists: s.settings.lists, out });
  return out;
}

/**
 * Base of the provisional seat numbers of the cadre members who have no `pid` yet (`PROV - index in the cadre list`);
 * used only for the choice, the assign gives the real `pid`, which is negative, unique and kept forever.
 * @decision Michael 26/10: every active cadre member can enter any post, by hand only.
 */
export const PROV = -1e6;

/**
 * A cadre member as a person (a «seat»), so the posts and the rules treat soldiers and cadre alike. `id` is the real
 * `pid` or a provisional number.
 */
export const cadreSeat = (c: Cadre, id: number = c.pid!): Person => ({
  id,
  cid: c.id,
  rank: c.rank,
  ...(c.origin ? { origin: c.origin } : {}),
  spec: c.spec || '',
  last: c.last,
  first: c.first,
  father: '',
  asm: c.am || '',
  phone: c.phone || '',
  room: null,
  si: '',
  post: null,
  role: c.role || null,
  essos: '',
  attached: false,
  active: c.active,
  notes: '',
  ...(c.monthMax ? { monthMax: c.monthMax } : {}),
  ...(c.weapon ? { weapon: c.weapon } : {}),
  ...(c.wtype ? { wtype: c.wtype } : {}),
  ...(c.rack ? { rack: c.rack } : {}),
  ...(c.wpos ? { wpos: c.wpos } : {}),
});

/** The cadre member of a seat number: real (`pid`) or provisional (`PROV`). */
export const cadreOf = (s: Pick<AppState, 'cadreList'>, pid: number): Cadre | undefined =>
  pid <= PROV ? (s.cadreList || [])[PROV - pid] : pid < 0 ? (s.cadreList || []).find((c) => c.pid === pid) : undefined;

/**
 * The next free seat number of a cadre member (negative, never given again).
 * @param gone the deleted people (core/people/personDelete.ts): their numbers are never given again either
 */
export const nextCadrePid = (cl: Cadre[], gone?: Person[]): number =>
  Math.min(0, ...cl.map((y) => y.pid ?? 0), ...(gone || []).map((y) => y.id)) - 1;

/**
 * With desks (`block` given), after a command that wrote the cadre list: every member gets his seat number at once (a desk
 * that does not own the list could not keep a number it gave), and the numbers made by this command are taken from the
 * block of the desk, in the list and in the seats. The one place for all writers, also for a list the screen has made
 * (month fill). No desks = `next` as it is.
 * @see test/desk-cadre-numbers.test.ts
 */
export function blockCadrePids(prev: AppState, next: AppState, block?: number): AppState {
  if (block === undefined || next.cadreList === prev.cadreList) return next;
  const used = [...prev.cadreList.flatMap((c) => c.pid ?? []), ...(prev.gone || []).map((p) => p.id)];
  const old = new Set(used);
  const taken = used.flatMap((pid) => (pid < 0 ? [-pid] : []));
  const take = (): number => {
    const free = nextInBlock(taken, block);
    taken.push(free);
    return -free;
  };
  // the numbers this command made, in the order it gave them (-1 before -2)
  const made = next.cadreList.flatMap((c) => (c.pid != null && !old.has(c.pid) ? [c.pid] : [])).sort((a, b) => b - a);
  const moved = new Map(made.map((pid) => [pid, take()]));
  const now = (pid: number): number => moved.get(pid) ?? pid;
  const seats = (day: Record<string, number>) =>
    Object.fromEntries(Object.entries(day).map(([k, pid]) => [k, now(pid)]));
  return {
    ...next,
    cadreList: next.cadreList.map((c) => {
      const pid = c.pid == null ? take() : now(c.pid);
      return pid === c.pid ? c : { ...c, pid };
    }),
    guards: made.length
      ? Object.fromEntries(
          Object.entries(next.guards).map(([d, day]) => [d, day === prev.guards[d] ? day : seats(day)]),
        )
      : next.guards,
  };
}

const seatsIdx = new WeakMap<Cadre[], Person[]>();

/** The cadre members who have (or had) seats, as people. Also the ones out of strength, for the history. */
export function cadreSeats(s: Pick<AppState, 'cadreList'>): Person[] {
  const cl = s.cadreList || [];
  let v = seatsIdx.get(cl);
  if (!v) {
    v = cl.filter((c) => c.pid != null).map((c) => cadreSeat(c));
    seatsIdx.set(cl, v);
  }
  return v;
}

const seatPplIdx = new WeakMap<Person[], { cl: Cadre[]; v: Person[] }>();

/**
 * The people chosen for a post: the soldiers and the cadre members with duties (in strength, with a limit). Also used
 * in the Έλεγχος υπηρεσιών.
 */
export function seatPeople(s: Pick<AppState, 'people' | 'cadreList'>): Person[] {
  const cl = s.cadreList || [];
  const c = seatPplIdx.get(s.people);
  if (c && c.cl === cl) return c.v;
  const extra = cadreSeats(s).filter((p) => p.active && p.monthMax);
  const v = extra.length ? [...s.people, ...extra] : s.people;
  seatPplIdx.set(s.people, { cl, v });
  return v;
}

const pickIdx = new WeakMap<Person[], { cl: Cadre[]; v: Person[] }>();

/**
 * The people chosen by hand for a post (Θέσεις, «Αλλαγή…», ΦΡΟΥΡΑ): the soldiers and ALL the active cadre members, with
 * a provisional number for the ones that have no `pid` yet.
 */
export function pickPeople(s: Pick<AppState, 'people' | 'cadreList'>): Person[] {
  const cl = s.cadreList || [];
  const c = pickIdx.get(s.people);
  if (c && c.cl === cl) return c.v;
  const extra = cl.flatMap((x, i) => (x.active ? [cadreSeat(x, x.pid ?? PROV - i)] : []));
  const v = extra.length ? [...s.people, ...extra] : s.people;
  pickIdx.set(s.people, { cl, v });
  return v;
}

const seatMapIdx = new WeakMap<Person[], { cl: Cadre[]; gone: Person[] | undefined; m: Map<number, Person> }>();

/**
 * Who is in a seat: a soldier, or a cadre member (negative number). Also the deleted people (`gone`), for the names
 * in their old duties.
 */
export function seatMap(s: Pick<AppState, 'people' | 'cadreList' | 'gone'>): Map<number, Person> {
  const pm = personMap(s.people);
  const cl = s.cadreList || [];
  const gone = s.gone?.length ? s.gone : undefined;
  if (!gone && !cl.some((c) => c.pid != null)) return pm;
  const c = seatMapIdx.get(s.people);
  if (c && c.cl === cl && c.gone === gone) return c.m;
  const m = new Map(pm);
  for (const p of cadreSeats(s)) m.set(p.id, p);
  for (const p of gone || []) if (!m.has(p.id)) m.set(p.id, p);
  seatMapIdx.set(s.people, { cl, gone, m });
  return m;
}

const rosterIdx = new WeakMap<CadreDuty[], Map<ISODate, CadreDuty[]>>();
const NO_ROSTER: CadreDuty[] = [];
/**
 * The duties of the cadre schedule (core/cadre/duty.ts) of one day, from an index per array (no scan for every member of
 * the ΗΚΑΙ). Empty when there is none.
 */
export function rosterOn(s: Pick<AppState, 'cadreDuties'>, d: ISODate): CadreDuty[] {
  const all = s.cadreDuties;
  if (!all || !all.length) return NO_ROSTER;
  let m = rosterIdx.get(all);
  if (!m) {
    m = new Map();
    for (const x of all) {
      const l = m.get(x.date);
      if (l) l.push(x);
      else m.set(x.date, [x]);
    }
    rosterIdx.set(all, m);
  }
  return m.get(d) || NO_ROSTER;
}
/** The «ΗΚΑΙ» column the member counts in on day `d` from a duty of the schedule ('' = no duty, or it counts in no column). */
export function rosterCol(s: Pick<AppState, 'cadreDuties' | 'settings'>, cid: string, d: ISODate): string {
  const l = rosterOn(s, d);
  if (!l.length) return '';
  const groups = s.settings.cadreDuty?.groups || [];
  for (const x of l)
    if (x.cid === cid)
      for (const g of groups) {
        const v = g.services?.find((y) => y.id === x.svc);
        if (v?.hkCol) return v.hkCol;
      }
  return '';
}
/**
 * A column of a cadre member (duty or absence): an own column that was deleted counts in the default, so he is not lost
 * from the ΗΚΑΙ (prevented: 'yp'; absent: 'ka').
 */
export const hkColOk = (col: string, lists?: UserLists): string =>
  HK_COL_KEY.test(col) && !hkColsOf(lists).some((x) => x.key === col) ? 'yp' : col;
/**
 * The ΗΚΑΙ column that counts a cadre member from a duty of the schedule on day `d`, exactly as `hkaiClassify` ranks it
 * ('' = none).
 */
export const cadreRosterCol = (s: Pick<AppState, 'cadreDuties' | 'settings'>, cid: string, d: ISODate): string => {
  const col = rosterCol(s, cid, d);
  return col ? hkColOk(col, s.settings.lists) : '';
};
const NO_ABS: CadreAbs[] = [];
/** The status of a cadre member on a day (the first, if they overlap by mistake). An «Επίπληξη» is only a record: never it. */
export const cadreAbsOn = (
  s: Pick<AppState, 'cadreAbs' | 'settings'>,
  cid: string,
  date: ISODate,
): CadreAbs | undefined =>
  liveCadreAbs(s.cadreAbs || NO_ABS, s.settings.lists).find((x) => x.cid === cid && x.from <= date && date <= x.to);
