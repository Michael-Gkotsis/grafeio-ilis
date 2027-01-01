// The list of all columns of the page for one unit.
//
// Purpose: `catalogueOf(state)` = every `ColDef` with the word of the daily report (ΗΚΑΙ, ΗΚΑΛ, ΗΚΑΠ) filled in,
//   `colTexts` = the same without the functions (what goes to the screen), `colById`.
// Does NOT: compute a value.
// Owner layer: core/tableview (pure).
// Why: one list for the engine, the «Στήλες» window and the help of a column.
// Covering test: test/tableview-run.test.ts.
import type { AppState } from '../model/state';
import { reportOf } from '../model/unit';
import { dayColumns } from './catalogueDay';
import { moreDayColumns } from './catalogueDayMore';
import { otherDayColumns } from './catalogueDayOther';
import { familyColumns } from './catalogueFamilies';
import { reportColumns } from './catalogueReport';
import { PLACE_REFS, roomColumns } from './catalogueRooms';
import { factColumns } from './catalogueSoldier';
import { countMoreColumns } from './catalogueSoldierCounts';
import { factMoreColumns } from './catalogueSoldierMore';
import { periodMoreColumns } from './catalogueSoldierPeriod';
import { vehicleColumns, weaponColumns } from './catalogueWeapons';
import { periodColumns } from './cataloguePeriod';
import { fillReport } from './columnsMeta';
import { cadreRuleOf } from './count';
import { overDaysOf } from './overDays';
import { cadreDayColumns } from './catalogueDayCadre';
import { endColumns } from './catalogueDayEnds';
import { registerColumns } from './catalogueDayRegister';
import type { ColDef } from './colDef';
import type { ColPage, ColText } from './types';

const fillPage = (p: ColPage, r: string): ColPage =>
  'none' in p ? { none: fillReport(p.none, r) } : { ...p, label: fillReport(p.label, r) };

/** The order of the sections of the day columns. */
const DAY_SECTIONS = [
  'Δύναμη',
  'Υπηρεσίες',
  'Άδειες',
  'Καταστάσεις',
  'Ιατρικά',
  'Ποινές',
  'Αιτήσεις',
  'Έξοδοι',
  'Κωλυόμενοι με δήλωση',
  'Στελέχη',
  'Θάλαμοι',
  'Οπλισμός',
  'Οχήματα',
  'Υλικά',
  'Λήξεις',
  '{ΗΚΑΙ}',
  'Κενά στοιχεία',
];
/** The order of the sections of the soldier columns. */
const SOLDIER_SECTIONS = [
  'Στοιχεία',
  'Υπηρεσίες',
  'Άδειες',
  'Ιατρικά',
  'Ποινές',
  'Κινήσεις',
  'Έξοδοι',
  'Θάλαμοι',
  'Οπλισμός',
  'Κενά στοιχεία',
  'Δικά μου πεδία',
];

/** The columns in the order of their sections (inside a section they keep their order). */
const bySection = (l: ColDef[], order: string[]): ColDef[] =>
  [...l].sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section));

/** `cadreAbs` and `cadreList`: a ready kind of cadre leave, or a rank that is not in the list, has a column once used. */
type State = Pick<AppState, 'settings'> & Partial<Pick<AppState, 'ownFields' | 'cadreAbs' | 'cadreList' | 'roomPlans'>>;
interface Made {
  list: ColDef[];
  byId: Map<string, ColDef>;
}
/** Per settings object: the columns made for each set of state lists (the same arrays give the same columns). */
const made = new WeakMap<object, { keys: readonly unknown[]; made: Made }[]>();
/** How many of them are kept for one settings object. */
const KEPT = 4;
/** The settings objects of `withAbsent`: their columns stay, whatever lists the engine puts in the state. */
const filled = new WeakMap<object, Made>();

function build(s: State): ColDef[] {
  const st = s.settings;
  const report = reportOf(st);
  const day = [
    ...dayColumns(),
    ...moreDayColumns(),
    ...otherDayColumns(),
    ...weaponColumns(st.lists),
    ...vehicleColumns(),
    ...registerColumns(st),
    ...cadreDayColumns(st, s.cadreAbs || [], s.cadreList || []),
    ...endColumns(),
    ...reportColumns(st),
    ...familyColumns(st),
  ];
  const soldier = [
    ...periodColumns(),
    ...periodMoreColumns(st),
    ...factColumns(s),
    ...factMoreColumns(),
    ...countMoreColumns(st),
  ];
  const rooms = roomColumns(s);
  day.push(...rooms.filter((c) => c.day));
  soldier.push(...rooms.filter((c) => c.per));
  return [...bySection(day, DAY_SECTIONS), ...bySection(soldier, SOLDIER_SECTIONS)].map((c) => ({
    ...c,
    name: fillReport(c.name, report),
    section: fillReport(c.section, report),
    means: fillReport(c.means, report),
    how: fillReport(c.how, report),
    ...(c.not ? { not: fillReport(c.not, report) } : {}),
    ...(c.family ? { family: { ...c.family, label: fillReport(c.family.label, report) } } : {}),
    page: fillPage(c.page, report),
    ...(c.day ? { overDays: overDaysOf(c) } : {}),
    ...(cadreRuleOf(c.id) ? { cadre: true as const } : {}),
  }));
}

// why the last one: the columns of the κατόψεις exist only with a plan, and no plan changes them
const keysOf = (s: State): unknown[] => [s.ownFields, s.cadreAbs, s.cadreList, !!s.roomPlans?.length];

const madeOf = (list: ColDef[]): Made => ({ list, byId: new Map(list.map((c) => [c.id, c])) });

function keep(s: State, list: ColDef[]): Made {
  const m = madeOf(list);
  const others = (made.get(s.settings) ?? []).slice(1 - KEPT);
  made.set(s.settings, [...others, { keys: keysOf(s), made: m }]);
  return m;
}

function madeFor(s: State): Made {
  const own = filled.get(s.settings);
  if (own) return own;
  const keys = keysOf(s);
  const hit = made.get(s.settings)?.find((e) => e.keys.every((k, i) => k === keys[i]));
  return hit?.made ?? keep(s, build(s));
}

/** The columns for this state. */
export const catalogueOf = (s: State): ColDef[] => madeFor(s).list;

/** The column with this id, or undefined. */
export const colById = (s: State, id: string): ColDef | undefined => madeFor(s).byId.get(id);

/** A column that has no value anywhere: an office lacks this kind of the family. */
const stub = (t: ColText): ColDef => ({
  ...t,
  val: t.val === 'text' ? 'text' : 'num',
  per: () => null,
  ...(t.shape === 'day' ? { day: () => ({ num: null }) } : {}),
});

/** A column an office can lack: a kind of a family, or a column of the κατόψεις (no plan there). */
export const canBeAbsent = (t: Pick<ColText, 'id' | 'family'>): boolean =>
  !!t.family || t.id in PLACE_REFS || t.id === 'f.bed' || t.id === 'f.locker';

/**
 * A state that also knows the family columns of `wanted` that it lacks (every value null). For «Όλη η Μονάδα», where
 * one office may not have a leave kind or a ΗΚΑΙ row of another. A local column is never added.
 * @returns `s` itself when nothing is missing, else a shallow copy (the state is never changed)
 */
export function withAbsent(s: AppState, wanted: ColText[]): AppState {
  const have = madeFor(s).byId;
  const missing = wanted.filter((t) => canBeAbsent(t) && !t.local && !have.has(t.id));
  if (!missing.length) return s;
  const copy = { ...s, settings: { ...s.settings } };
  const list = [...catalogueOf(copy), ...missing.map(stub)];
  filled.set(copy.settings, madeOf(list));
  return copy;
}

/** The columns without their functions. */
export const colTexts = (s: State): ColText[] =>
  catalogueOf(s).map(
    ({ day: _d, per: _p, agg: _a, reason: _r, list: _l, yes: _y, group: _g, pair: _pa, each: _e, ...t }) => t,
  );
