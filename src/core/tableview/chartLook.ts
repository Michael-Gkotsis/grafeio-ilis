// What the user chose in the chart of a table: its type, its columns and its lines.
//
// Purpose: `ChartLook`, one plain serialisable object, and `readChartLook`, its reader; `ViewLook` = how a view opens.
// Does NOT: decide whether a type fits the data (renderer/pages/tableview/model/chartTypes.ts) or store anything.
// Owner layer: core/tableview (pure).
// Why: a saved view keeps this object, so its shape and its reader live here; every field is optional and a
//   missing one means «as the app proposes».
// Covering test: test/tableview-chart-types.test.ts.

/** The ways to draw: columns, bars, line, stacked parts, pie, and «Πόσοι έκαναν» (soldiers only). */
export const CHART_TYPES = ['columns', 'bars', 'line', 'stack', 'pie', 'count'] as const;
/** One way to draw. */
export type ChartType = (typeof CHART_TYPES)[number];

/** The most number columns of one chart. */
export const CHART_MAX_COLS = 4;
/** The most lines a stored choice can leave out. */
const MAX_OFF = 1000;

/** A chosen column and its colour (1 to 4): it keeps the colour when another column goes. */
export interface LookCol {
  id: string;
  slot: number;
}

/** The choice of the user. */
export interface ChartLook {
  type?: ChartType;
  cols?: LookCol[];
  /** Keys of the rows left out; the others (also rows that appear later) are drawn. */
  rowsOff?: string[];
  /** Own rows the user put in a chart of parts («Πίτα», «Σε κομμάτια»), where they start left out. */
  mineOn?: string[];
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const isSlot = (x: unknown): x is number =>
  Number.isInteger(x) && (x as number) >= 1 && (x as number) <= CHART_MAX_COLS;

function readCols(x: unknown): LookCol[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out = x.reduce<LookCol[]>((list, c) => {
    if (!isObj(c) || typeof c.id !== 'string' || !c.id || !isSlot(c.slot)) return list;
    const taken = list.some((o) => o.id === c.id || o.slot === c.slot);
    if (!taken && list.length < CHART_MAX_COLS) list.push({ id: c.id, slot: c.slot });
    return list;
  }, []);
  return out.length ? out : undefined;
}

function readOff(x: unknown): string[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const out = [...new Set(x.filter((k): k is string => typeof k === 'string' && !!k))].slice(0, MAX_OFF);
  return out.length ? out : undefined;
}

/** A stored choice; junk is dropped and it never throws. */
export function readChartLook(x: unknown): ChartLook {
  if (!isObj(x)) return {};
  const type = CHART_TYPES.find((t) => t === x.type);
  const cols = readCols(x.cols);
  const rowsOff = readOff(x.rowsOff);
  const mineOn = readOff(x.mineOn);
  return {
    ...(type ? { type } : {}),
    ...(cols ? { cols } : {}),
    ...(rowsOff ? { rowsOff } : {}),
    ...(mineOn ? { mineOn } : {}),
  };
}

/**
 * How a view opens: missing = as a table. `chart` = the choices the chart starts with (none = as the app proposes).
 * Stored on an own saved view (`SavedView.look`) or, for a view that cannot be changed, in the prefs of this PC.
 */
export interface ViewLook {
  open: 'chart';
  chart?: ChartLook;
}

/** A stored opening choice; anything else is «table» (undefined). Never throws. */
export function readViewLook(x: unknown): ViewLook | undefined {
  if (!isObj(x) || x.open !== 'chart') return undefined;
  const chart = readChartLook(x.chart);
  return Object.keys(chart).length ? { open: 'chart', chart } : { open: 'chart' };
}
