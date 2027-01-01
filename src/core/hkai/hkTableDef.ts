// The definition of a «ΗΚΑΙ» table of a new paper (PC.6d1): what it counts, its columns, its rows and its totals.
//
// Purpose: `HkTableDef` (stored in `Report.hk` / `RepTable.hk`), `HkTCol`, the limits and `readHkTable`, the reader that never
//   throws and drops what the engine cannot use.
// Does NOT: count anybody (hkTable.ts), make the paper (core/reports/hkResolve.ts) or check that a column key still exists in the
//   lists of the unit (the grid does, on the day of the paper).
// Owner layer: core/hkai (pure). Why: `Report` (core/model/reportTypes.ts) holds one in the settings, so this file imports only the
//   type of a value (core/model/lists.ts) and `isValSrc`. An older version does not know the field: it sees a blank table.
// @decision Michael 15/12 (mockups C15–C17): cadre and soldiers in the SAME table; the totals are formulas or numbers.
// Covering test: test/pc6d-hk-table.test.ts.
import { readRule } from '../conds/valueRule';
import type { HkValSrc } from '../model/lists';

/** One column the user ticked: a state of the ΗΚΑΙ (its key `yp`, `ka`, `u3`…) or a value of the app. `head` = the user's heading. */
export type HkTCol = { k: 'state'; col: string; head?: string } | { k: 'val'; val: HkValSrc; head?: string };
/** What a row of the table is. */
export type HkTBy = 'rank' | 'group' | 'room' | 'company';
/** A group of ΗΚΑΙ rows counted as ONE row of the table (`ranks` are names of ΗΚΑΙ rows). */
export interface HkTGroup {
  name: string;
  ranks: string[];
}
/** The totals the user asked for; `formulas` = the totals are formulas of Excel, else numbers. */
export interface HkTTotals {
  kolSum?: boolean;
  absSum?: boolean;
  avail?: boolean;
  total?: boolean;
  rowSums?: boolean;
  formulas?: boolean;
}
/** The stored definition. `word` = the word of the paper («ΗΚΑΙ», «ΗΚΑΛ», «ΗΚΑΠ» or the user's own). */
export interface HkTableDef {
  word?: string;
  who: 'all' | 'soldiers';
  cols: HkTCol[];
  rows: { by: HkTBy; groups?: HkTGroup[]; hideEmpty?: boolean };
  totals: HkTTotals;
  /** PC.6d3: `'app'` = the back page of the app's ΗΚΑΙ is the second sheet of the paper (only when the paper comes out instead of the ΗΚΑΙ). */
  back?: 'app';
}
/** The most columns of a table. */
export const HK_T_COLS_MAX = 24;
/** The most groups of rows. */
export const HK_T_GROUPS_MAX = 40;
/** The longest heading, group name and word. */
export const HK_T_TEXT_MAX = 40;
/** The most ΗΚΑΙ rows in one group. */
export const HK_T_RANKS_MAX = 40;

const VAL_KINDS = ['post', 'role', 'room', 'outs', 'stay', 'svc', 'own'];
// the rule of `isValSrc` (core/people/hkInfoCols.ts), copied: `Report` imports this file, and that one reaches the settings (an import cycle)
function isValSrc(v: unknown): v is HkValSrc {
  const x = v as { k?: unknown; v?: unknown; f?: unknown; rule?: unknown } | null;
  if (!x || typeof x.k !== 'string' || !VAL_KINDS.includes(x.k)) return false;
  if (x.k === 'outs' || x.k === 'stay') return true;
  if (x.k === 'own') return typeof x.f === 'string' && x.f.trim() !== '' && readRule(x.rule) !== null;
  if (x.k === 'room') return Number.isInteger(x.v) && (x.v as number) >= 1;
  return typeof x.v === 'string' && x.v.trim() !== '';
}

const BYS: HkTBy[] = ['rank', 'group', 'room', 'company'];
const FLAGS: (keyof HkTTotals)[] = ['kolSum', 'absSum', 'avail', 'total', 'rowSums', 'formulas'];
const text = (v: unknown, max = HK_T_TEXT_MAX): string =>
  typeof v === 'string'
    ? [...v]
        .filter((ch) => ch.charCodeAt(0) >= 32 && ch !== '{' && ch !== '}') // no control letters, no braces (a word of the form)
        .join('')
        .trim()
        .slice(0, max)
    : '';
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function readCol(v: unknown): HkTCol | null {
  if (!isObj(v)) return null;
  const head = text(v.head);
  const h = head ? { head } : {};
  if (v.k === 'state') {
    const col = text(v.col, 12);
    return /^[a-z][a-z0-9]{0,11}$/.test(col) && col !== 'bl' ? { k: 'state', col, ...h } : null;
  }
  return v.k === 'val' && isValSrc(v.val) ? { k: 'val', val: v.val, ...h } : null;
}
function readGroups(v: unknown): HkTGroup[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, HK_T_GROUPS_MAX).flatMap((g): HkTGroup[] => {
    if (!isObj(g)) return [];
    const name = text(g.name);
    const ranks = (Array.isArray(g.ranks) ? g.ranks : [])
      .map((r) => text(r))
      .filter((r, i, a) => r && a.indexOf(r) === i)
      .slice(0, HK_T_RANKS_MAX);
    return name && ranks.length ? [{ name, ranks }] : [];
  });
}

/**
 * The definition as it is stored; never throws.
 * @returns null when it cannot be used: not an object, no valid column, a row kind that is not known, or groups without a group
 *   (a `by: 'group'` with no good group); a double state column and the columns after the 24th are dropped
 * @see test/pc6d-hk-table.test.ts
 */
export function readHkTable(v: unknown): HkTableDef | null {
  if (!isObj(v) || !isObj(v.rows) || !isObj(v.totals)) return null;
  const by = v.rows.by as HkTBy;
  if (!BYS.includes(by)) return null;
  const seen = new Set<string>();
  const cols = (Array.isArray(v.cols) ? v.cols : []).flatMap((x): HkTCol[] => {
    const c = readCol(x);
    const key = c ? (c.k === 'state' ? 's:' + c.col : 'v:' + JSON.stringify(c.val)) : '';
    if (!c || seen.has(key)) return [];
    seen.add(key);
    return [c];
  });
  const groups = readGroups(v.rows.groups);
  if (!cols.length || (by === 'group' && !groups.length)) return null;
  const totals: HkTTotals = {};
  for (const f of FLAGS) if (v.totals[f] === true) totals[f] = true;
  const word = text(v.word);
  return {
    ...(word ? { word } : {}),
    who: v.who === 'soldiers' ? 'soldiers' : 'all',
    cols: cols.slice(0, HK_T_COLS_MAX),
    rows: { by, ...(by === 'group' ? { groups } : {}), ...(v.rows.hideEmpty === true ? { hideEmpty: true } : {}) },
    totals,
    ...(v.back === 'app' ? { back: 'app' as const } : {}),
  };
}
