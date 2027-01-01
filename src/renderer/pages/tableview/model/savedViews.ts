// The saved views of the page: the list of the switch, the open one, and the columns that are gone.
//
// Purpose: `listViews` (own, other offices, the office looked at), `pickView` (the route, else the first own),
//   `fitDef` (the table without the columns that do not exist here), `missingFilters`, `colNames` and the small words.
// Does NOT: save anything (model/useViews.ts sends the commands) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: a view made long ago, or by another office, may name a column that is not here; the table still opens.
// Covering test: test/tableview-views-screen.test.ts.
import { renamedDef, type TableDef } from '../../../../core/tableview';
import {
  asksEveryOffice,
  goneViewCols,
  viewColIds,
  viewDef,
  VIEW_NAME_MAX,
  type SavedView,
} from '../../../../core/tableview/savedView';
import { withoutCols } from '../../../../core/tableview/fitDef';
import { deskOf, shownKept } from '../../../../core/tableview/viewShare';
import { upperKey } from '../../../../core/lib/text';
import type { AppState } from '../../../../shared/domain';
import { colOf } from './edit';
import { baseColOf, colsIn, isOwnId } from '../../../../core/tableview';

/** Where a view of the list comes from. */
export type Section = 'own' | 'other' | 'copy';

/** A view as the page shows it. */
export interface PageView {
  id: string;
  name: string;
  def: TableDef;
  section: Section;
  /** The stored view. */
  saved: SavedView;
  /** «από το 2ο Γραφείο», for a view this desk did not make. */
  note?: string;
  /** This desk may rename, write over and delete it. */
  canChange: boolean;
  /** False = a newer version wrote its table. */
  readable: boolean;
  every: boolean;
}

/** What the list is made from. */
export interface ViewSources {
  /** The saved views of the own office. */
  own: readonly SavedView[];
  /** The saved views in the data of the office looked at; [] in the own office. */
  copy: readonly SavedView[];
  desk: string;
  deskNames: Readonly<Record<string, string>>;
}

/** A table that no version reads stands in for one a newer version wrote; it is never asked. */
const NO_TABLE: TableDef = { v: 1, row: { by: 'day' }, cols: [], period: { k: 'month' } };

function paged(v: SavedView, section: Section, id: string, note: string, canChange: boolean): PageView {
  const def = viewDef(v);
  return {
    id,
    name: v.name,
    def: def ?? NO_TABLE,
    section,
    saved: v,
    ...(note && { note }),
    canChange,
    readable: !!def,
    every: asksEveryOffice(v),
  };
}

/** The list of the switch, in its order. */
export function listViews(x: ViewSources): PageView[] {
  const shown = shownKept(x.own, x.desk, true);
  const mine = shown.filter((v) => !v.from && deskOf(v) === x.desk);
  const others = shown.filter((v) => !mine.includes(v));
  const who = (v: SavedView) => (v.from ? 'από ' + v.from.name : 'από το ' + (x.deskNames[deskOf(v)] || deskOf(v)));
  return [
    ...mine.map((v) => paged(v, 'own', v.id, '', true)),
    ...others.map((v) => paged(v, 'other', v.id, who(v), false)),
    // why the prefix: a view of another office may have the id of an own one
    ...x.copy.map((v) => paged(v, 'copy', 'copy:' + v.id, '', false)),
  ];
}

/**
 * The view that opens with no route param: the chosen one of this PC, else the first own view (made at this desk, then
 * shared by another desk), else one from the office above. A view of the office looked at does not open by itself.
 *
 * @returns undefined when there is none: the page is then empty
 */
export function firstView(list: PageView[], tvFirst: unknown): PageView | undefined {
  const readable = list.filter((v) => v.readable);
  const kept = readable.filter((v) => v.section !== 'copy');
  return (
    readable.find((v) => v.id === tvFirst) ??
    kept.find((v) => v.section === 'own') ??
    kept.find((v) => !v.saved.from) ??
    kept[0]
  );
}

/** The view of the route param `tvw`; an unknown id (a deleted view) gives the one that opens first. */
export function pickView(list: PageView[], tvw: unknown, tvFirst: unknown): PageView | undefined {
  return list.find((v) => v.id === tvw && v.readable) ?? firstView(list, tvFirst);
}

/** The columns a table names: shown, sorted by, and filtered by. */
const filterIds = (def: TableDef): string[] => [...(def.who ?? []), ...(def.rows ?? [])].flat().map((c) => c.f);

/** The group column of a thing table («Κάτω από γραμμές ομάδας»). */
const underId = (def: TableDef): string[] => (def.row.by === 'thing' && def.row.under ? [def.row.under] : []);

/** The columns of the filters that do not exist here: the table cannot be asked until the user takes them out. */
export const missingFilters = (s: AppState, def: TableDef): string[] =>
  [...new Set(filterIds(def))].filter((id) => !colOf(s, def, id));

/** A column of the catalogue that exists here (an own column is not one). */
const hasCol = (s: AppState, def: TableDef) => (id: string) => !isOwnId(id) && !!colOf(s, def, id);

/** The shown columns of `def` that do not exist here; an own column is gone when a column of its formula is. */
export const goneCols = (s: AppState, def: TableDef): string[] => [
  ...new Set([...goneViewCols(def, hasCol(s, def)), ...underId(def).filter((id) => !hasCol(s, def)(id))]),
];

/**
 * `def` without the shown, sorted and barred columns that do not exist here. The filters stay as they are
 * (`missingFilters`): leaving one out would change who is counted.
 */
export function fitDef(s: AppState, stored: TableDef): TableDef {
  // a hidden or compared line of a choice that got a new name is the same line
  const def = renamedDef(s, stored);
  const gone = new Set(goneCols(s, def));
  if (!gone.size && !lostPct(s, def).length) return def;
  return withoutCols(def, gone, (id) => !gone.has(id) && !!colOf(s, def, id));
}

/** The names of the columns of a table, stored with the view so a gone column can still be named. */
export const colNames = (s: AppState, def: TableDef, old?: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    [...new Set([...viewColIds(def), ...underId(def)])].flatMap((id) => {
      const name = colOf(s, def, id)?.name ?? old?.[id];
      return name ? [[id, name]] : [];
    }),
  );

const nameOf = (names: Record<string, string> | undefined, id: string) => names?.[id] || 'χωρίς όνομα';

const quoted = (names: Record<string, string> | undefined, ids: string[]) =>
  ids.map((id) => '«' + nameOf(names, id) + '»').join(', ');

/** «Η στήλη «Χ» δεν βγαίνει: λείπει η «Ψ»», for an own column whose formula names a column that is not here. */
function ownGone(s: AppState, def: TableDef, id: string, names?: Record<string, string>): string {
  const col = def.own!.find((c) => c.id === id)!;
  const missing = colsIn(col.f).filter((t) => !hasCol(s, def)(t));
  return 'Η στήλη «' + col.name + '» δεν βγαίνει: λείπει η ' + quoted(names, missing);
}

/** The percentages of shown columns that are of a column that is not here: the number stays. */
const lostPct = (s: AppState, def: TableDef): [string, string][] =>
  Object.entries(def.pct ?? {}).flatMap(([id, spec]): [string, string][] => {
    const base = baseColOf(spec);
    return base && def.cols.includes(id) && hasCol(s, def)(id) && !hasCol(s, def)(base) ? [[id, base]] : [];
  });

/** «Η στήλη «Χ» δεν υπάρχει πια» / «2 στήλες δεν υπάρχουν πια: «Χ», «Ψ»», '' when all exist. */
export function goneWords(ids: string[], names?: Record<string, string>): string {
  if (!ids.length) return '';
  if (ids.length === 1) return 'Η στήλη «' + nameOf(names, ids[0]) + '» δεν υπάρχει πια';
  return ids.length + ' στήλες δεν υπάρχουν πια: ' + quoted(names, ids);
}

/** The line above the table: the gone columns, then a sentence for each own column that cannot be made. */
export function goneText(s: AppState, def: TableDef, names?: Record<string, string>): string {
  const ids = goneCols(s, def);
  const own = ids.filter((id) => def.own?.some((c) => c.id === id));
  const plain = goneWords(
    ids.filter((id) => !own.includes(id)),
    names,
  );
  const shares = lostPct(s, def).map(
    ([id, base]) =>
      'Το ποσοστό της «' + (colOf(s, def, id)?.name ?? id) + '» δεν βγαίνει: λείπει η ' + quoted(names, [base]),
  );
  return [plain, ...own.map((id) => ownGone(s, def, id, names)), ...shares].filter(Boolean).join('. ');
}

/** The sentence of a table that cannot be asked. */
export function blockedWords(ids: string[], names?: Record<string, string>): string {
  const list = ids.map((id) => '«' + nameOf(names, id) + '»').join(', ');
  return (
    (ids.length === 1 ? 'Το φίλτρο για τη στήλη ' : 'Τα φίλτρα για τις στήλες ') +
    list +
    (ids.length === 1
      ? ' δεν γίνεται πια: η στήλη δεν υπάρχει. Βγάλε τον όρο.'
      : ' δεν γίνονται πια: οι στήλες δεν υπάρχουν. Βγάλε τους όρους.')
  );
}

/** «Ο μήνας (αντίγραφο)», then «(αντίγραφο 2)», never longer than a name may be. */
export function copyName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((t) => upperKey(t.trim())));
  const make = (n: number) => {
    const tail = n === 1 ? ' (αντίγραφο)' : ' (αντίγραφο ' + n + ')';
    return name.slice(0, VIEW_NAME_MAX - tail.length).trimEnd() + tail;
  };
  let n = 1;
  while (used.has(upperKey(make(n)))) n += 1;
  return make(n);
}

/** A table as a view keeps it: a month chosen by name is kept as «this month», the kind of period. */
export function keptDef(def: TableDef): TableDef {
  return def.period.k === 'month' && def.period.ym ? { ...def, period: { k: 'month' } } : def;
}

/** A new view id. */
export const newViewId = (): string => 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
