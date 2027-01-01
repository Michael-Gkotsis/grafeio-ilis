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
import { factColumns } from './catalogueSoldier';
import { countMoreColumns } from './catalogueSoldierCounts';
import { factMoreColumns } from './catalogueSoldierMore';
import { periodMoreColumns } from './catalogueSoldierPeriod';
import { vehicleColumns, weaponColumns } from './catalogueWeapons';
import { periodColumns } from './cataloguePeriod';
import { fillReport } from './columnsMeta';
import { cadreRuleOf } from './count';
import { overDaysOf } from './overDays';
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
  'Οπλισμός',
  'Οχήματα',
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
  'Οπλισμός',
  'Κενά στοιχεία',
  'Δικά μου πεδία',
];

/** The columns in the order of their sections (inside a section they keep their order). */
const bySection = (l: ColDef[], order: string[]): ColDef[] =>
  [...l].sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section));

type State = Pick<AppState, 'settings'> & Partial<Pick<AppState, 'ownFields'>>;
interface Made {
  list: ColDef[];
  byId: Map<string, ColDef>;
}
/** Per settings object, then per list of own fields (the same arrays give the same columns). */
const made = new WeakMap<object, Map<object | null, Made>>();

function build(s: State): ColDef[] {
  const st = s.settings;
  const report = reportOf(st);
  const day = [
    ...dayColumns(),
    ...moreDayColumns(),
    ...otherDayColumns(),
    ...weaponColumns(st.lists),
    ...vehicleColumns(),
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

function madeFor(s: State): Made {
  let byFields = made.get(s.settings);
  if (!byFields) {
    byFields = new Map();
    made.set(s.settings, byFields);
  }
  const fields = s.ownFields ?? null;
  let m = byFields.get(fields);
  if (!m) {
    const list = build(s);
    m = { list, byId: new Map(list.map((c) => [c.id, c])) };
    byFields.set(fields, m);
  }
  return m;
}

/** The columns for this state. */
export const catalogueOf = (s: State): ColDef[] => madeFor(s).list;

/** The column with this id, or undefined. */
export const colById = (s: State, id: string): ColDef | undefined => madeFor(s).byId.get(id);

/** A column that has no value anywhere: an office lacks this kind of the family. */
const stub = (t: ColText): ColDef => ({ ...t, val: t.val === 'text' ? 'text' : 'num', per: () => null });

/**
 * A state that also knows the family columns of `wanted` that it lacks (every value null). For «Όλη η Μονάδα», where
 * one office may not have a leave kind or a ΗΚΑΙ row of another. A local column is never added.
 * @returns `s` itself when nothing is missing, else a shallow copy (the state is never changed)
 */
export function withAbsent(s: AppState, wanted: ColText[]): AppState {
  const have = madeFor(s).byId;
  const missing = wanted.filter((t) => t.family && !t.local && !have.has(t.id));
  if (!missing.length) return s;
  const copy = { ...s, settings: { ...s.settings } };
  const list = [...catalogueOf(copy), ...missing.map(stub)];
  made.set(copy.settings, new Map([[copy.ownFields ?? null, { list, byId: new Map(list.map((c) => [c.id, c])) }]]));
  return copy;
}

/** The columns without their functions. */
export const colTexts = (s: State): ColText[] =>
  catalogueOf(s).map(({ day: _d, per: _p, agg: _a, reason: _r, list: _l, yes: _y, group: _g, ...t }) => t);
