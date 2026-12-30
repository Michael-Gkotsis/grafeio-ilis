// The lines of the table with one row for each office of a total, and the offices it leaves out.
//
// Purpose: `tableRows` (the tree of the offices + the numbers of each office + the open rows → the lines) and
//   `leftOut` (the offices that have no numbers, with the reason).
// Does NOT: count anybody (the page passes the numbers of each office) or draw (ui/OfficeTable.tsx).
// Owner layer: renderer/widgets/office-table. Why: pure, so the lines are tested without a render.
// Rule: a line is the sum of its office and every office under it. An open line shows first the office alone, only when
//   it has people of its own, then the offices one step under it. An office with no numbers anywhere in it is no line.
// Covering test: test/office-table.test.ts.
import { ONLY_IT, nodeIds, subOf, type OfficeNode } from '../../../../core/org';

/** A number, or a word in its place: '' = not known yet, «—» = that office cannot give it. */
export type Cell = number | string;

/** Office id → the cells of that office alone, one for each column. One column is its strength (the first by default). */
export type OfficeValues<T extends Cell = Cell> = Map<string, T[]>;

/** One line. `to` = the scope id a press opens (null = the own office). */
export interface OfficeLine {
  key: string;
  name: string;
  depth: number;
  cells: Cell[];
  to: string | null;
  /** The office has offices under it: the line has ▸ / ▾. */
  twist?: 'open' | 'closed';
}

const counted = (n: OfficeNode, values: OfficeValues): boolean => nodeIds(n).some((id) => values.has(id));

const add = (a: Cell, b: Cell): Cell =>
  typeof a !== 'number' ? (typeof b === 'number' ? b : a || b) : typeof b === 'number' ? a + b : a;

/** The columns added up; a column no office can give keeps its word. */
export const sumCells = (rows: Cell[][]): Cell[] =>
  rows.reduce<Cell[]>((acc, v) => (acc.length ? acc.map((x, i) => add(x, v[i])) : [...v]), []);

const sum = (ids: string[], values: OfficeValues): Cell[] =>
  sumCells(ids.flatMap((id) => (values.has(id) ? [values.get(id)!] : [])));

/** How the lines are made: the column that says if an office has people, and the lines that stay without any. */
export interface LineRules {
  strength?: number;
  stay?: ReadonlySet<string>;
}

/** The office has something to show: a number over 0 in the column `strength`; with no such column in any, or a «—». */
export const hasPeople = (id: string, values: OfficeValues, { strength }: LineRules = {}): boolean => {
  const cells = values.get(id) ?? [];
  return (strength === undefined ? cells : [cells[strength]]).some((n) =>
    typeof n === 'number' ? n > 0 : n === '—' && strength === undefined,
  );
};

function lineOf(
  n: OfficeNode,
  values: OfficeValues,
  depth: number,
  open: ReadonlySet<string>,
  rules: LineRules,
): OfficeLine[] {
  if (!counted(n, values)) return [];
  if (n.only && !rules.stay?.has(n.id) && !hasPeople(n.id, values, rules)) return [];
  const under = n.below.filter((c) => counted(c, values));
  const line: OfficeLine = {
    key: n.id,
    name: n.only ? n.name + ONLY_IT : n.name,
    depth,
    cells: sum(nodeIds(n), values),
    to: n.self ? null : under.length ? subOf(n.id) : n.id,
    ...(under.length ? { twist: open.has(n.id) ? 'open' : 'closed' } : {}),
  };
  if (line.twist !== 'open') return [line];
  const alone: OfficeLine[] = hasPeople(n.id, values, rules)
    ? [{ key: n.id + ':alone', name: n.name + ONLY_IT, depth: depth + 1, cells: values.get(n.id)!, to: n.id }]
    : [];
  return [line, ...alone, ...under.flatMap((c) => lineOf(c, values, depth + 1, open, rules))];
}

export const tableRows = (
  nodes: OfficeNode[],
  values: OfficeValues,
  open: ReadonlySet<string>,
  rules: LineRules = {},
): OfficeLine[] => nodes.flatMap((n) => lineOf(n, values, 0, open, rules));

/** «3ος Λόχος (χωρίς εφαρμογή)» for each office of the tree with no numbers. */
export const leftOut = (nodes: OfficeNode[], values: OfficeValues): string[] =>
  nodes.flatMap((n) => [
    ...(values.has(n.id) || n.self
      ? []
      : [n.name + ('noApp' in n.office && n.office.noApp ? ' (χωρίς εφαρμογή)' : ' (δεν έστειλε πακέτο)')]),
    ...leftOut(n.below, values),
  ]);
