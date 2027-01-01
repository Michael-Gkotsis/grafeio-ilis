// The rows of the menu on a column heading or a row name, and the small rules behind them.
//
// Purpose: `colMenu` / `rowMenu` = the groups of rows with their words; `filterKindFor` and `withFilterLine` = the new
//   filter line; `neighbour` = where the focus goes when a heading leaves.
// Does NOT: draw the menu (ui/HeadMenu.tsx) or run a row (model/useHeadMenu.ts).
// Owner layer: renderer/pages/tableview (pure).
// Why: which rows show depends on the column, the row kind and the turn, so it is tested without a screen.
// Covering test: test/tableview-headmenu.test.ts.
import type { ColDef, EndKey, PctOf, PctShow, TableDef } from '../../../../core/tableview';
import { defaultEnds } from '../../../../core/tableview/ends';
import type { AppState } from '../../../../shared/domain';
import { BLANK, type Draft, type FilterKind, filterCols, opsFor } from '../../../features/table-conds';
import { endChoices, MAX_CONDS, MAX_GROUPS } from './edit';
import { sortDirs } from '../../../features/table-conds';

/** What a row of a menu does. */
export type MenuId =
  | 'up'
  | 'down'
  | 'filter'
  | 'back'
  | 'fwd'
  | 'hide'
  | 'bar'
  | 'meaning'
  | 'derive'
  | 'edit'
  | 'delete'
  | 'card'
  | 'left'
  | 'right'
  | 'drop'
  | 'hideGroup'
  | 'choose'
  | `end:${EndKey}`
  | `as:${'num' | PctShow}`
  | `of:${'row' | 'total' | 'col'}`;

/** One row of a menu. */
export interface MenuItem {
  id: MenuId;
  label: string;
  /** A tick row: true when it is on. */
  check?: boolean;
  /** Why the row is closed; undefined = open. */
  off?: string;
  /** A small title over the group of this row (the first of its group). */
  head?: string;
  /** The menu stays open after this row. */
  stay?: boolean;
  /** A short reason under the label of a closed row (in place of the tooltip). */
  note?: string;
}

/** What the percentage rows need: the choice in use and why a base is closed. */
export interface PctMenu {
  show: 'num' | PctShow;
  of?: PctOf;
  /** The name of the other column in use. */
  other?: string;
  rowWhy: string;
  totalWhy: string;
}

/** What `colMenu` needs to know. */
export interface ColMenuInput {
  col: ColDef;
  def: TableDef;
  /** The column has numbers, so it can have a bar. */
  numeric: boolean;
  /** A filter line can be made from this column. */
  filter: boolean;
  /** A column the user made: it can be changed or taken out of the table for good. */
  own?: boolean;
  /** A running total: it has no order of its own. */
  running?: boolean;
  /** A formula can name this column, so a new own column can start from it. */
  derive?: boolean;
  /** Only for a column that can be a percentage. */
  pct?: PctMenu;
}

const SHOWS: ['num' | PctShow, string][] = [
  ['num', 'Αριθμό'],
  ['pct', 'Ποσοστό'],
  ['both', 'Αριθμό και ποσοστό'],
];

/** «Δείξε το ως» and, while a percentage is on, «Ποσοστό από». */
function pctItems({ pct }: ColMenuInput): MenuItem[][] {
  if (!pct) return [];
  const as: MenuItem[] = SHOWS.map(([show, label], i) => ({
    id: `as:${show}` as const,
    label,
    check: pct.show === show,
    stay: true,
    ...(i === 0 ? { head: 'Δείξε το ως' } : {}),
  }));
  if (pct.show === 'num') return [as];
  const base = (id: 'row' | 'total' | 'col', label: string, on: boolean, why = ''): MenuItem => ({
    id: `of:${id}`,
    label,
    check: on,
    stay: true,
    ...(why ? { off: why, note: why } : {}),
  });
  const other = typeof pct.of === 'object';
  return [
    as,
    [
      { ...base('row', 'Τη Δύναμη της γραμμής', pct.of === 'row', pct.rowWhy), head: 'Ποσοστό από' },
      base('total', 'Το σύνολο της στήλης', pct.of === 'total', pct.totalWhy),
      base('col', other && pct.other ? 'Στήλη «' + pct.other + '»' : 'Άλλη στήλη…', other),
    ],
  ];
}

const sortItems = ({ col, def }: ColMenuInput): MenuItem[] =>
  sortDirs(col).map(({ dir, label }) => ({
    id: dir,
    label,
    check: def.sort?.col === col.id && def.sort.dir === dir,
  }));

function moveItems({ col, def }: ColMenuInput): MenuItem[] {
  const at = def.cols.indexOf(col.id);
  const [back, fwd] = def.turned ? ['Πιο πάνω', 'Πιο κάτω'] : ['Πιο αριστερά', 'Πιο δεξιά'];
  return [
    { id: 'back', label: back, stay: true, ...(at <= 0 ? { off: 'Είναι πρώτη' } : {}) },
    { id: 'fwd', label: fwd, stay: true, ...(at >= def.cols.length - 1 ? { off: 'Είναι τελευταία' } : {}) },
    {
      id: 'hide',
      label: 'Κρύψε τη στήλη',
      ...(def.cols.length <= 1 ? { off: 'Ο πίνακας θέλει μία στήλη' } : {}),
    },
  ];
}

/** One tick for each closing line of the table; a comparison has none. */
function endItems({ numeric, def }: ColMenuInput): MenuItem[] {
  if (!numeric || def.cmp) return [];
  const on = defaultEnds(def);
  return endChoices(def)
    .filter((e) => !e.closed)
    .map((e, i) => ({
      id: `end:${e.key}` as const,
      label: e.label,
      check: on.includes(e.key),
      ...(i === 0 ? { head: 'Στο τέλος του πίνακα' } : {}),
    }));
}

/** The groups of the menu of a column; a turned table has up and down and no bar. */
export function colMenu(c: ColMenuInput): MenuItem[][] {
  // a comparison has its own order
  const first: MenuItem[] = [
    ...(c.running || c.def.cmp ? [] : sortItems(c)),
    ...(c.filter ? [{ id: 'filter' as const, label: 'Φίλτρο σε αυτή τη στήλη…' }] : []),
  ];
  const bar: MenuItem[] =
    c.numeric && !c.def.turned
      ? [{ id: 'bar', label: 'Μπάρα στα κελιά', check: !!c.def.bars?.includes(c.col.id) }]
      : [];
  const derive: MenuItem[] = c.derive ? [{ id: 'derive', label: 'Νέα στήλη από αυτή…' }] : [];
  const own: MenuItem[] = c.own
    ? [
        { id: 'edit', label: 'Άλλαξε τη στήλη…' },
        {
          id: 'delete',
          label: 'Διαγραφή της στήλης',
          ...(c.def.cols.length <= 1 ? { off: 'Ο πίνακας θέλει μία στήλη' } : {}),
        },
      ]
    : [];
  const meaning: MenuItem[] = [{ id: 'meaning', label: 'Τι σημαίνει' }];
  return [first, ...pctItems(c), moveItems(c), bar, endItems(c), own, derive, meaning].filter((g) => g.length);
}

/** The menu of the name of an own row: `at` of `n` own rows; in a turned table it is a column. */
export function ownRowMenu(at: number, n: number, turned: boolean): MenuItem[][] {
  const [back, fwd] = turned ? ['Πιο αριστερά', 'Πιο δεξιά'] : ['Πιο πάνω', 'Πιο κάτω'];
  return [
    [{ id: 'edit', label: 'Άλλαξε…' }],
    [
      { id: 'back', label: back, stay: true, ...(at <= 0 ? { off: 'Είναι πρώτη' } : {}) },
      { id: 'fwd', label: fwd, stay: true, ...(at >= n - 1 ? { off: 'Είναι τελευταία' } : {}) },
    ],
    [{ id: 'meaning', label: 'Τι σημαίνει' }],
    [{ id: 'delete', label: turned ? 'Σβήσε τη στήλη' : 'Σβήσε τη γραμμή' }],
  ];
}

/** The menu of a compared thing, the column of the screen: `at` of `n`. */
export function thingMenu(at: number, n: number): MenuItem[][] {
  return [
    [
      { id: 'left', label: 'Αριστερά', stay: true, ...(at <= 0 ? { off: 'Είναι πρώτη' } : {}) },
      { id: 'right', label: 'Δεξιά', stay: true, ...(at >= n - 1 ? { off: 'Είναι τελευταία' } : {}) },
    ],
    [{ id: 'drop', label: "Βγάλ' το από τη σύγκριση" }],
  ];
}

/** What a row name stands for: a person with a card, a group line over lines, or another line. */
export type RowTarget = 'person' | 'group' | 'row';

/**
 * @param card - the soldier's card can open from here (own office, not read only)
 * @param off - why hiding is closed (too many rows hidden), else undefined
 */
export function rowMenu(target: RowTarget, card: boolean, off?: string): MenuItem[][] {
  const closed = off ? { off } : {};
  const hide: MenuItem =
    target === 'group'
      ? { id: 'hideGroup', label: 'Κρύψε όλη την ομάδα', ...closed }
      : { id: 'hide', label: 'Κρύψε τη γραμμή', ...closed };
  return [
    target === 'person' && card ? [{ id: 'card' as const, label: 'Άνοιξε την καρτέλα' }] : [],
    [hide, { id: 'choose' as const, label: 'Διάλεξε γραμμές…' }],
  ].filter((g) => g.length);
}

/** The filter that can use the column: the soldiers first, else the lines (a table of days or groups). */
export function filterKindFor(s: AppState, def: TableDef, id: string, allOffices: boolean): FilterKind | null {
  if (filterCols(s, def, 'who', allOffices).some((c) => c.id === id)) return 'who';
  const byLine = !def.cmp && (def.row.by === 'day' || def.row.by === 'group');
  return byLine && filterCols(s, def, 'rows', allOffices).some((c) => c.id === id) ? 'rows' : null;
}

/** `lines` with a new line for `col` in the last group; null when there is no room. */
export function withFilterLine(lines: Draft[][], col: ColDef, kind: FilterKind): Draft[][] | null {
  const line: Draft = { ...BLANK, f: col.id, op: opsFor(col, kind)[0].id };
  const groups = lines.length ? lines : [[]];
  const last = groups[groups.length - 1];
  const kept = last.filter((l) => l.f);
  if (kept.length < MAX_CONDS) return [...groups.slice(0, -1), [...kept, line]];
  return groups.length < MAX_GROUPS ? [...groups, [line]] : null;
}

/** The nearest key after `from` that stays, else the nearest one before it. */
export function neighbour(
  keys: string[],
  from: string,
  gone: ReadonlySet<string> = new Set([from]),
): string | undefined {
  const at = keys.indexOf(from);
  const stays = (k: string) => !gone.has(k);
  return keys.slice(at + 1).find(stays) ?? [...keys.slice(0, Math.max(0, at))].reverse().find(stays);
}
