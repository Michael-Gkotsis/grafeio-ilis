// The comparison of the page: which kinds and things there are, and the changes a tick makes to the table.
//
// Purpose: `kindsFor`, `thingsOf`, `menOf`, `keysOf`, `addThing`, `dropThing`, `moveThing`, `setDiff`, `chipsOf`.
// Does NOT: count anything (core/tableview), keep state (model/useSetup.ts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: a comparison is one kind of thing at a time; a tick of another kind starts a new list.
// Covering test: test/tableview-compare-screen.test.ts.
import {
  canCompare,
  cmpMax,
  groupFields,
  groupWords,
  isOwnKey,
  knownGroup,
  lineIds,
  ownKeyOf,
  periodSpans,
  shortName,
  type CmpPeriod,
  type CompareKind,
  type Comparison,
  type OwnKey,
  type RowSpec,
  type TableDef,
} from '../../../../core/tableview';
import { roomName, roomsOn } from '../../../../core/model/roomNames';
import { platoonsOf, roomCfg } from '../../../../core/model/settingsAccess';
import { collator } from '../../../../core/lib/text';
import type { AppState } from '../../../../shared/domain';
import type { ISODate } from '../../../../shared/dates';
import { fitsCol, setRow } from './edit';
import { idShown } from './shownCols';
import { sideShown } from '../../../shared/lib/functions';

/** What the user picks in «Τι συγκρίνεις». */
export type CmpKind = 'room' | 'platoon' | 'esso' | 'period' | 'person' | 'office' | OwnKey;

const KIND_LABELS: Record<Exclude<CmpKind, OwnKey>, string> = {
  room: 'Θάλαμοι',
  platoon: 'Ουλαμοί',
  esso: 'Σειρές ΕΣΣΟ',
  period: 'Περίοδοι',
  person: 'Στρατιώτες',
  office: 'Γραφεία',
};

/** The word of a kind: a ready one, or the name of the field. */
export const kindLabel = (s: AppState, kind: CmpKind): string =>
  isOwnKey(kind) ? groupWords(s, kind).many : KIND_LABELS[kind];

/** An office below that can be compared. */
export interface OfficeRef {
  id: string;
  name: string;
  /** Steps below the direct child it is under. */
  depth?: number;
}

/** What the unit and the shown scope give to a comparison. */
export interface CmpContext {
  state: AppState;
  today: ISODate;
  offices: readonly OfficeRef[];
  /** The page shows every office below: only offices and periods can be compared there. */
  everyOffice: boolean;
}

/** One thing that can be ticked: `key` is what the definition keeps, as text. */
export interface Thing {
  key: string;
  label: string;
  /** An office below another: set in under it in the list. */
  depth?: number;
}

/** The series the soldiers in strength have. */
const series = (s: AppState): string[] =>
  [...new Set(s.people.flatMap((p) => (p.active && p.essos ? [p.essos] : [])))].sort(collator.compare);

/** The kinds that can be compared here, in the order of the chips. */
export function kindsFor(c: CmpContext): CmpKind[] {
  const { state } = c;
  const offices: CmpKind[] = c.offices.length ? ['office'] : [];
  if (c.everyOffice) return [...offices, 'period'];
  // rooms, series and soldiers are soldiers: they go with «Στρατιώτες»
  if (!sideShown(state.settings, 'p')) return ['period', ...offices];
  const rooms: CmpKind[] = roomsOn(state.settings) ? ['room'] : [];
  if (rooms.length && platoonsOf(state.settings).length) rooms.push('platoon');
  const esso: CmpKind[] = series(state).length ? ['esso'] : [];
  const own: CmpKind[] = groupFields(state).map(ownKeyOf);
  return [...rooms, ...esso, ...own, 'period', 'person', ...offices];
}

/** The most months back that are offered by name. */
const MONTHS_BACK = 12;

/** The key of a period: `b:2` = two months back, `r:from:to` = fixed days. */
export const periodKey = (p: CmpPeriod): string => (p.k === 'back' ? 'b:' + p.n : 'r:' + p.from + ':' + p.to);

const periodOfKey = (key: string): CmpPeriod => {
  const [k, a, b] = key.split(':');
  return k === 'b' ? { k: 'back', n: Number(a) } : { k: 'range', from: a, to: b };
};

/** The name of one period on its own (no cut to the days of another one). */
export const periodName = (key: string, today: ISODate): string =>
  periodSpans([periodOfKey(key)], { today, now: 0 })[0].label;

/** The things of a kind, without soldiers (see `menOf`); periods: this month and the twelve before. */
export function thingsOf(c: CmpContext, kind: Exclude<CmpKind, 'person'>): Thing[] {
  const { state } = c;
  if (kind === 'office')
    return c.offices.map((o) => ({ key: o.id, label: o.name, ...(o.depth ? { depth: o.depth } : {}) }));
  if (kind === 'period')
    return Array.from({ length: MONTHS_BACK + 1 }, (_, n) => {
      const key = 'b:' + n;
      return { key, label: periodName(key, c.today) };
    });
  if (kind === 'room') {
    const n = roomCfg(state.settings).n;
    const extra = state.people.flatMap((p) => (p.active && p.room && p.room > n ? [p.room] : []));
    const nums = [...Array.from({ length: n }, (_, i) => i + 1), ...[...new Set(extra)].sort((a, b) => a - b)];
    return nums.map((r) => ({ key: String(r), label: roomName(state.settings, r) }));
  }
  if (isOwnKey(kind)) return lineIds(state, kind);
  if (kind === 'platoon') return platoonsOf(state.settings).map((p) => ({ key: p.name, label: p.name }));
  return series(state).map((x) => ({ key: x, label: x }));
}

/** A soldier of the search list. */
export interface Man extends Thing {
  rank: string;
  room: string;
  /** Rank, name and father, for the search. */
  search: string;
}

/** The soldiers in strength by name; namesakes are told apart by the father's name. */
export function menOf(s: AppState): Man[] {
  const active = s.people.filter((p) => p.active);
  const count = new Map<string, number>();
  for (const p of active) count.set(shortName(p), (count.get(shortName(p)) ?? 0) + 1);
  return [...active]
    .sort((a, b) => collator.compare(a.last, b.last) || collator.compare(a.first, b.first))
    .map((p) => {
      const twin = (count.get(shortName(p)) ?? 0) > 1 && p.father;
      const label = (p.last + ' ' + p.first).trim() + (twin ? ' του ' + p.father : '');
      return {
        key: String(p.id),
        label,
        rank: p.rank,
        room: p.room == null ? '' : roomName(s.settings, p.room),
        search: p.rank + ' ' + label,
      };
    });
}

/** The kind of the comparison of a table; null when it compares nothing. */
export function kindOfDef(def: TableDef): CmpKind | null {
  const c = def.cmp;
  if (!c) return null;
  if (c.by !== 'group') return c.by;
  return def.row.by === 'group' && canCompare(def.row.key) ? (def.row.key as CmpKind) : null;
}

/** The keys of the compared things, in their order. */
export function keysOf(def: TableDef): string[] {
  const c = def.cmp;
  if (!c) return [];
  return c.by === 'period' ? c.list.map(periodKey) : c.ids.map(String);
}

/** The kind the panel opens on: the compared one, else the one that fits the rows of the table. */
export function openKind(def: TableDef, kinds: CmpKind[]): CmpKind {
  const now = kindOfDef(def);
  const row = def.row;
  const fit: CmpKind | undefined =
    now ??
    (row.by === 'group' && canCompare(row.key)
      ? (row.key as CmpKind)
      : row.by === 'person'
        ? 'person'
        : row.by === 'office'
          ? 'office'
          : row.by === 'day'
            ? 'period'
            : undefined);
  return fit && kinds.includes(fit) ? fit : kinds[0];
}

/** The columns a kind starts with when fewer than two of the table's columns fit it. */
const READY: Record<Exclude<CmpKind, OwnKey>, string[]> = {
  room: ['pd.men', 'str.present', 'pd.duty', 'pd.per', 'pd.hol', 'pd.leave'],
  platoon: ['pd.men', 'str.present', 'pd.duty', 'pd.per', 'pd.hol', 'pd.leave'],
  esso: ['pd.men', 'str.present', 'pd.duty', 'pd.per', 'pd.hol', 'pd.leave'],
  person: ['pd.duty', 'pd.hol', 'dt.last', 'pd.leave', 'lv.kan'],
  office: ['str.total', 'str.present', 'str.away'],
  period: ['pd.duty', 'pd.per', 'pd.hol', 'pd.leave', 'pd.med'],
};

const rowOf = (kind: CmpKind): RowSpec =>
  kind === 'person'
    ? { by: 'person' }
    : kind === 'office' || kind === 'period'
      ? { by: 'office' }
      : { by: 'group', key: kind };

const compareOf = (kind: CmpKind, keys: string[]): Comparison =>
  kind === 'period'
    ? { by: 'period', list: keys.map(periodOfKey) }
    : kind === 'person'
      ? { by: 'person', ids: keys.map(Number) }
      : { by: kind === 'office' ? 'office' : 'group', ids: keys };

/** The table that starts a comparison of this kind with one thing. */
function start(s: AppState, def: TableDef, kind: CmpKind, key: string): TableDef {
  const { cmp: _cmp, turned: _turned, ...plain } = def;
  const row = rowOf(kind);
  const { sort: _s, then: _t, rows: _r, hide: _h, day: _d, bars: _b, ends: _e, ...base } = setRow(s, plain, row);
  const next: TableDef = { ...base, row, turned: true, cmp: compareOf(kind, [key]) };
  const fitting = (ids: string[]) => ids.filter((id) => idShown(s.settings, id) && fitsCol(s, next, id));
  const kept = fitting(def.cols);
  const cols = kept.length >= 2 ? kept : [...new Set([...kept, ...fitting(READY[isOwnKey(kind) ? 'room' : kind])])];
  return { ...next, cols: cols.length ? cols : base.cols };
}

/** Where a new thing goes: before the first one that comes after it in the list (periods: by their first day). */
function insert(c: CmpContext, kind: CmpKind, keys: string[], key: string): string[] {
  if (kind === 'person') return [...keys, key];
  const order =
    kind === 'period' ? (k: string) => periodSpans([periodOfKey(k)], { today: c.today, now: 0 })[0].from : null;
  const list = order ? [] : thingsOf(c, kind).map((t) => t.key);
  const after = (k: string) => (order ? order(k) > order(key) : list.indexOf(k) > list.indexOf(key));
  const at = keys.findIndex(after);
  return at < 0 ? [...keys, key] : [...keys.slice(0, at), key, ...keys.slice(at)];
}

/** True when no more things of this kind fit the comparison of `def`. */
export const isFull = (def: TableDef, kind: CmpKind): boolean =>
  kindOfDef(def) === kind && keysOf(def).length >= cmpMax(def.cmp!.by);

/**
 * Why the other tick boxes are closed.
 *
 * @param offices - the noun of the offices below in the plural («λόχοι»), in place of «γραφεία»
 */
export const fullWords = (kind: CmpKind, offices?: string): string => {
  const word =
    kind === 'office' && offices ? offices.toLowerCase() : isOwnKey(kind) ? 'τιμές' : KIND_LABELS[kind].toLowerCase();
  return 'Ως ' + cmpMax(kind === 'person' ? 'person' : ('group' as CompareKind)) + ' ' + word + ' σε μια σύγκριση';
};

const withCmp = (def: TableDef, kind: CmpKind, keys: string[]): TableDef => {
  const diff = def.cmp?.diff ? { diff: true as const } : {};
  return { ...def, cmp: { ...compareOf(kind, keys), ...diff } };
};

/** Ticks a thing: a table that compares nothing, or another kind, starts a new list with it. */
export function addThing(c: CmpContext, def: TableDef, kind: CmpKind, key: string): TableDef {
  if (kindOfDef(def) !== kind) return start(c.state, def, kind, key);
  const keys = keysOf(def);
  return keys.includes(key) || isFull(def, kind) ? def : withCmp(def, kind, insert(c, kind, keys, key));
}

/** Takes a thing out; null when it was the last one (the comparison ends). */
export function dropThing(def: TableDef, key: string): TableDef | null {
  const kind = kindOfDef(def)!;
  const keys = keysOf(def).filter((k) => k !== key);
  return keys.length ? withCmp(def, kind, keys) : null;
}

/** Moves a thing one place left (-1) or right (1). */
export function moveThing(def: TableDef, key: string, by: -1 | 1): TableDef {
  const keys = keysOf(def);
  const at = keys.indexOf(key);
  const to = at + by;
  if (at < 0 || to < 0 || to >= keys.length) return def;
  const next = [...keys];
  next[at] = keys[to];
  next[to] = key;
  return withCmp(def, kindOfDef(def)!, next);
}

/** «Διαφορά» on or off. */
export function setDiff(def: TableDef, on: boolean): TableDef {
  if (!def.cmp) return def;
  const { diff: _old, ...rest } = def.cmp;
  return { ...def, cmp: (on ? { ...rest, diff: true } : rest) as Comparison };
}

/** The ordinary table of the same rows: what is left of a saved comparison with no things. */
export function plainOf(def: TableDef): TableDef {
  const { cmp: _cmp, turned: _turned, ...rest } = def;
  return rest;
}

/** The chips of the line «Συγκρίνονται», in the order of the table. */
export function chipsOf(c: CmpContext, def: TableDef): Thing[] {
  const kind = kindOfDef(def);
  if (!kind) return [];
  const keys = keysOf(def);
  if (kind === 'person') {
    const men = new Map(menOf(c.state).map((m) => [m.key, m]));
    const people = new Map(c.state.people.map((p) => [String(p.id), p]));
    return keys.map((key) => {
      const p = people.get(key);
      const father = men.get(key)?.label.match(/ του .*$/)?.[0] ?? '';
      return { key, label: p ? shortName(p) + father : key };
    });
  }
  if (kind === 'period') return keys.map((key) => ({ key, label: periodName(key, c.today) }));
  if (kind === 'office') {
    const names = new Map(c.offices.map((o) => [o.id, o.name]));
    return keys.map((key) => ({ key, label: names.get(key) ?? key }));
  }
  return keys.map((key) => ({ key, label: knownGroup(c.state, kind, key) ?? key }));
}
