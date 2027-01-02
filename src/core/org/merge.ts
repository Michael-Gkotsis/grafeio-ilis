// One read-only state that joins the states of several offices.
//
// Purpose: `mergeStates`, `createJoin` (the same, one office at a time), `remapPid`, `mergePerson`, `mergeStatus`.
// Does NOT: copy seats (`guards` stays empty: every duty is a `dutyLog` entry), weapons, vehicles, exit rules or saved
//   work, and never changes its inputs.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the collective lists and totals of a higher office read one state; two offices use the same soldier numbers, so
//   every soldier id of another office gets its stable slot and every cadre / status / request id gets the office id as a
//   prefix. The own office keeps its ids as they are (its seats already name the soldiers of the offices below by slot).
//   The ΗΚΑΙ of the joined state is the sum of the offices, each counted by its own lists and time (core/model/joined.ts);
//   the joined lists (joinLists.ts) are what the screens show: there the same item name is one item, the first wins.
// Covering tests: test/levels-core.test.ts, test/levels-joined-state.test.ts.
import { placesGearOf } from '../armory/placesGear';
import { gearOf } from '../assets/gear';
import { dutyCfgOf } from '../cadre/dutyCfg';
import type { ISODate } from '../lib/dates';
import { allBlocks } from '../duty/capability';
import type { Cadre, CadreAbs, CadreDutyGroup } from '../model/cadreRecord';
import type { OwnField } from '../model/ownField';
import type { Person } from '../model/person';
import type { PersonRequest } from '../model/records';
import type { Settings } from '../model/settings';
import { emptyState, type AppState } from '../model/state';
import type { Status } from '../model/status';
import { hkRowList, svcAbsent, svcColOf } from '../people/hkRows';
import { liveGuards } from '../duty/liveGuards';
import { DEFAULT_HK_TIME } from '../duty/statuses';
import { cadreRowOf } from '../people/rankSide';
import { dutiesOf } from './joinDuties';
import { homeOf } from './joinHome';
import { joinOwnFields, type OfficeFields } from './joinOwn';
import { listJoiner, type OfficeLists } from './joinLists';
import { addCadreDuties, addHandData, manualOf, type RecordSource } from './joinRecords';
import type { Office } from './types';

/** Soldier or cadre seat number of office `index` (0-based): `(index+1) * 1_000_000 + id`; the sign is kept. */
export const remapPid = (index: number, id: number): number => {
  const v = (index + 1) * 1_000_000 + Math.abs(id);
  return id < 0 ? -v : v;
};

/** One person of office `i` with the remapped id and `sub` = the office name (shared with the pool of L4.1). */
export const mergePerson = (p: Person, i: number, prefix: string, name: string): Person => ({
  ...p,
  id: remapPid(i, p.id),
  sub: name,
  ...(p.cid !== undefined && { cid: prefix + p.cid }),
  ...(p.moves && { moves: p.moves.map((m) => ({ ...m, ...(m.st !== undefined && { st: prefix + m.st }) })) }),
});

/** One status of office `i` with the remapped pid and the prefixed ids (shared with the pool of L4.1). */
export const mergeStatus = (s: Status, i: number, prefix: string): Status => ({
  ...s,
  id: prefix + s.id,
  pid: remapPid(i, s.pid),
  ...(s.req !== undefined && { req: prefix + s.req }),
});

const mergeRequest = (r: PersonRequest, i: number, prefix: string): PersonRequest => ({
  ...r,
  id: prefix + r.id,
  pid: remapPid(i, r.pid),
  ...(r.sid !== undefined && { sid: prefix + r.sid }),
});

const mergeCadre = (c: Cadre, i: number, prefix: string, name: string): Cadre => ({
  ...c,
  id: prefix + c.id,
  sub: name,
  ...(c.pid !== undefined && { pid: remapPid(i, c.pid) }),
});

const mergeAbs = (a: CadreAbs, prefix: string): CadreAbs => ({ ...a, id: prefix + a.id, cid: prefix + a.cid });

export interface JoinOffice {
  office: Office;
  state: AppState;
  /** The stable slot of the office (`slotOf`); missing = its place in the list. */
  slot?: number;
  /** The office of this PC: put it first. */
  own?: true;
}

export interface JoinOptions {
  /** The own office is joined too: its lists keep their keys. */
  counted?: boolean;
  /** The id of the own office. */
  self?: string;
  /** The duty rules of the own office; missing = the defaults. */
  rules?: AppState['rules'];
  /** The day the weapons and vehicles of each office are counted for; missing = they are not counted. */
  today?: ISODate;
  /** The hour ('HH:MM') of that day; missing = the places of the weapons rooms are not counted. */
  hm?: string;
  /** The own fields of the own office, known also when it is not joined; missing = the joined own office's. */
  ownFields?: readonly OwnField[];
}

type Lists = Record<'people' | 'gone' | 'statuses' | 'requests' | 'cadreList' | 'cadreAbs', unknown[]>;

/** The slot of an office: -1 leaves every number as it is (`remapPid(-1, id)` = `id`). */
function identity(j: JoinOffice, at: number) {
  if (j.own) return { slot: -1, prefix: '', suffix: '' };
  return { slot: j.slot ?? at, prefix: j.office.id + ':', suffix: ' · ' + j.office.name };
}

function addRecords(out: AppState & Lists, j: JoinOffice, slot: number, prefix: string, names: OfficeLists): void {
  const { state } = j;
  const name = j.office.name;
  const soldier = (p: Person): Person => mergePerson(p, slot, prefix, name);
  out.people.push(...state.people.map(soldier));
  out.gone!.push(...(state.gone ?? []).map(soldier));
  for (const s of state.statuses) {
    const m = mergeStatus(s, slot, prefix);
    out.statuses.push(m.hkCol === undefined ? m : { ...m, hkCol: names.col(m.hkCol) });
  }
  out.requests.push(...state.requests.map((r) => mergeRequest(r, slot, prefix)));
  // the row is fixed here: the rank rules of one office are not the ones of another
  for (const c of state.cadreList ?? []) {
    const row = cadreRowOf(state.settings.lists, c);
    out.cadreList.push({ ...mergeCadre(c, slot, prefix, name), hk: names.row(row) ?? row });
  }
  out.cadreAbs.push(...(state.cadreAbs ?? []).map((a) => mergeAbs(a, prefix)));
}

/**
 * The numbers an office with no cadre list types in Settings (returned, and added to the joined ones), its filled seats
 * and whether it has a duty outside the camp.
 */
function addNumbers(out: AppState, state: AppState, names: OfficeLists): Record<string, number> {
  const st = state.settings;
  const joined = out.joined!;
  joined.svcAway ||= allBlocks(st).some((b) => svcAbsent(svcColOf(b.kind, b.hkCol, st.lists), st.lists));
  for (const [d, g] of Object.entries(liveGuards(state))) joined.seats[d] = (joined.seats[d] ?? 0) + Object.keys(g).length;
  const typed: Record<string, number> = {};
  if ((state.cadreList ?? []).some((c) => c.active)) return typed;
  for (const r of hkRowList(st.lists)) {
    const n = st.cadre[r] || 0;
    if (!n) continue;
    const row = names.row(r)!;
    typed[row] = (typed[row] ?? 0) + n;
    joined.cadreFixed[row] = (joined.cadreFixed[row] ?? 0) + n;
  }
  return typed;
}

const emptyJoined = (): AppState => ({
  ...emptyState(),
  gone: [],
  joined: { parts: [], cadreFixed: {}, svcAway: false, seats: {} },
});

/** The settings of the joined state: the own ones, with the joined lists and duty groups. */
function joinedSettings(
  own: Settings,
  lists: Settings['lists'],
  groups: CadreDutyGroup[],
  out: AppState,
  dutyStart: Settings['dutyStart'],
): Settings {
  const { centreToo: _centre, guests: _guests, ...rest } = own;
  return {
    ...rest,
    mode: 'unit',
    cadre: out.joined!.cadreFixed,
    ...(lists && { lists }),
    ...(dutyStart !== undefined && { dutyStart }),
    ...(groups.length && { cadreDuty: { ...dutyCfgOf(own), groups } }),
  };
}

const seatsLast = (a: { c?: string }, b: { c?: string }): number =>
  Number(a.c !== undefined) - Number(b.c !== undefined);

/** The value every office has, else `own`. */
const common = <T>(seen: Set<T>, own: T): T => (seen.size === 1 ? [...seen][0] : own);

/** The weapons and vehicles of one office, and with an hour the places of its weapons room. */
const gearAt = (state: AppState, day: ISODate, hm?: string) => ({
  ...gearOf(state, day),
  ...(hm && { places: placesGearOf(state, day, hm) }),
});

/**
 * Joins offices one at a time, so the caller can drop each office state before it reads the next one.
 * Call `add` for the own office first (with `own: true`), then the offices in tree order, then `done`.
 */
export function createJoin(own: Settings, opts: JoinOptions = {}) {
  const out = emptyJoined() as AppState & Lists;
  const lists = listJoiner(own.lists, !!opts.counted);
  const groups: CadreDutyGroup[] = [];
  const days = new Map<string, AppState['dutyLog'][string]>();
  const times = new Set<string>();
  const starts = new Set<Settings['dutyStart']>();
  const below: OfficeFields[] = []; // the own fields of the offices below, for `done`
  let mine = opts.ownFields;
  let at = 0; // the default slot: the place among the offices below
  return {
    add(j: JoinOffice): void {
      const { slot, prefix, suffix } = identity(j, j.own ? -1 : at++);
      const names = lists.add(j.state.settings.lists, j.office.name, !!j.own);
      const hkTime = j.state.rules?.hkTime || DEFAULT_HK_TIME;
      times.add(hkTime);
      starts.add(j.state.settings.dutyStart);
      addRecords(out, j, slot, prefix, names);
      if (j.own) mine ??= j.state.ownFields;
      else below.push({ fields: j.state.ownFields ?? [], pid: (id) => remapPid(slot, id), prefix });
      const src: RecordSource = {
        state: j.state,
        prefix,
        suffix,
        pid: (id) => remapPid(slot, id),
        svc: (key) => 'b:' + prefix + key.slice(2),
        names,
      };
      out.joined!.parts.push({
        id: j.office.id,
        name: j.office.name,
        ...(j.own && { own: true as const }),
        slot,
        lists: names.lists,
        hkTime,
        cadreFixed: addNumbers(out, j.state, names),
        manual: manualOf(src),
        home: homeOf(j.state, src.pid, prefix),
        ...(opts.today && { gear: gearAt(j.state, opts.today, opts.hm) }),
      });
      addHandData(out, src);
      addCadreDuties(out, src, groups);
      const self = j.own ? undefined : opts.counted ? opts.self : undefined;
      for (const [d, list] of dutiesOf({ ...src, below: !j.own, self, col: names.col })) {
        const into = days.get(d);
        if (into) into.push(...list);
        else days.set(d, list);
      }
    },
    done(): AppState {
      // plain entries before seats, as in every office's own cell: a man of an office below has his company's entries,
      // then the seats of the unit (which the own office puts in), then his company's seats
      out.dutyLog = Object.fromEntries([...days].map(([d, list]) => [d, list.sort(seatsLast)]));
      const start = common(starts, own.dutyStart);
      if (opts.rules) out.rules = opts.rules;
      out.settings = joinedSettings(own, lists.lists(), groups, out, start);
      out.rules = { ...out.rules, hkTime: common(times, out.rules.hkTime) };
      const ownFields = joinOwnFields(mine, below);
      if (ownFields) out.ownFields = ownFields;
      return out;
    },
  };
}

/**
 * One state for the collective lists and totals. `person.sub` and `cadre.sub` = the office name; settings = `own` with
 * `mode: 'unit'`. Ids that point to a record of the same office follow the record (see the header).
 * @see test/levels-joined-state.test.ts
 */
export function mergeStates(offices: JoinOffice[], own: Settings, opts: JoinOptions = {}): AppState {
  const join = createJoin(own, { counted: offices.some((o) => o.own), ...opts });
  for (const o of [...offices.filter((x) => x.own), ...offices.filter((x) => !x.own)]) join.add(o);
  return join.done();
}
