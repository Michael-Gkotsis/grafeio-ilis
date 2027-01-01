// The numbers of a «ΗΚΑΙ» table of a new paper on one day (PC.6d1).
//
// Purpose: `hkTableGrid(s, def, day)` gives the bands, the headings, the rows (with the numbers of every column and, when the
//   totals are formulas, the formula of each cell) and the check «Κάθε άτομο της μέρας μετρά μία φορά» of the table of `def`.
// Does NOT: write an Excel (main/reportHkPut.ts), make the form (core/reports/hkResolve.ts) or classify a person: the row and the
//   column of every person are the ones of `hkaiClassify`, the same call as the app's ΗΚΑΙ, so the totals agree with `hkaiCounts`.
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: Michael 15/12 (mockups C15–C17). The honest rule: «Σύνολο κωλυομένων» and «Σύνολο απόντων» of a row are ALL the people of
//   its prevented / absent states, also the states that are not a column; «Διαθέσιμοι» = Σύνολο δύναμης − Σύνολο απόντων (the rule of
//   the ΗΚΑΙ). A state with people that has no column is named in `check.missing`, so nobody is lost without a word.
//   ΣΥΝ. ΑΞΚΩΝ = the officer rows of the ΗΚΑΙ (`hkRowsOf().off`); ΣΥΝ. ΥΠΑΞΚΩΝ = the rows of the other ranks down to «Δεκανείς»
//   (own rows put among them included); ΣΥΝ. ΟΠΛΙΤΩΝ = the rest; civilian rows count only in «ΓΕΝΙΚΟ ΣΥΝΟΛΟ», as in the ΗΚΑΙ.
//   Hand-written cells (`hkaiManual`) and the typed cadre numbers count only with `who: 'all'`, like `hkaiCounts`.
// Formula words: `@i.j` = the cell of the sheet column i (0 = the row label, 1 = the first number) in row j of the table (0 = the
//   first row); main/reportHkPut.ts turns it into a real address.
// Covering test: test/pc6d-hk-table.test.ts.
import type { ISODate } from '../lib/dates';
import { collator, upper } from '../lib/text';
import { type HkWho, hkaiClassify } from '../duty/hkaiCount';
import { guestRowKey, guestRowName, readGuestKey } from '../esso/guestSplit';
import { guestsOn } from '../esso/guests';
import { roomWord } from '../model/roomNames';
import type { AppState } from '../model/state';
import { hkColLabelS, hkColShortS } from '../people/hkInfoCols';
import { HK_SOLDIERS_ROW, type HkRows, absKeysOf, kolKeysOf } from '../people/hkRows';
import { baseRow } from './hkMovedRows';
import { movedRowsOf, peopleOfRow } from './hkTableRank';
import { itemKey } from '../people/ranks';
import { hkValueGone, hkValueTest } from './hkValueCounts';
import type { HkTableDef } from './hkTableDef';

/** A column of the grid: what its numbers are. */
export type HkGridCol =
  | { t: 'total' }
  | { t: 'state'; key: string }
  | { t: 'kolSum' }
  | { t: 'absSum' }
  | { t: 'val'; i: number }
  | { t: 'avail' };
/** One row: `cells` = the numbers of the columns (`null` = empty), `f` = the formula of each cell (only with formulas on). */
export interface HkGridRow {
  label: string;
  cells: (number | null)[];
  f?: (string | null)[];
  /** A total row (ΣΥΝ. …, ΓΕΝΙΚΟ ΣΥΝΟΛΟ): the table writes it in bold. */
  total?: true;
  /** The indexes (in `rows`) of the rows a total row adds. */
  sumOf?: number[];
}
/** The table of one day. `heads[0]` is the heading of the label column, `heads[i + 1]` of `cols[i]`. */
export interface HkGrid {
  /** Bands over the columns: `from` = index in `cols`, `span` = how many columns. */
  bands: { text: string; from: number; span: number }[];
  heads: string[];
  cols: HkGridCol[];
  rows: HkGridRow[];
  check: {
    counted: number;
    people: number;
    missing: { col: string; name: string; n: number }[];
    /** Chosen state columns that are no column of the ΗΚΑΙ any more (the unit deleted the own column). */
    gone: string[];
    /** Headings of the value columns whose own field is hidden or deleted. */
    lost: string[];
  };
}

interface Leaf {
  label: string;
  /** The internal key of a rank row that «Μετρά ως» split or moved (`secondKey`); else the label. */
  key?: string;
  people: HkWho[];
  /** The ΗΚΑΙ rows whose typed cadre numbers and hand-written cells count here. */
  names: string[];
  /** A row that is drawn only when somebody is in it («ΧΩΡΙΣ ΘΑΛΑΜΟ», «ΣΤΕΛΕΧΗ», «ΛΟΙΠΑ»). */
  optional?: true;
  /** PF.3: a guest row of a hosted series; the label of the row it sits under («Στρατιώτες»). */
  after?: string;
}
const BAND_KOL = 'ΚΩΛΥΟΜΕΝΟΙ';
const BAND_ABS = 'ΑΠΟΝΤΕΣ';
const HEAD_TOTAL = 'ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ';
const HEAD_AVAIL = 'ΔΙΑΘΕΣΙΜΟΙ';

/** The columns in the order of the paper: total, prevented, absent, values, available. */
function planOf(
  s: AppState,
  def: HkTableDef,
): { cols: HkGridCol[]; heads: string[]; bands: HkGrid['bands']; gone: string[] } {
  const st = { lists: s.settings.lists, hkai: s.settings.hkai };
  const kolK = new Set(kolKeysOf(st.lists)),
    absK = new Set(absKeysOf(st.lists));
  const head = (key: string, own?: string): string => upper(own || hkColShortS(key, st).trim() || hkColLabelS(key, st));
  type Part = { col: HkGridCol; head: string; band?: string };
  const states = (keys: Set<string>, band: string): Part[] =>
    def.cols.flatMap((c) =>
      c.k === 'state' && keys.has(c.col)
        ? [{ col: { t: 'state', key: c.col } as HkGridCol, head: head(c.col, c.head), band }]
        : [],
    );
  const gone = def.cols.flatMap((c) => (c.k === 'state' && !kolK.has(c.col) && !absK.has(c.col) ? [c.col] : []));
  const vals = def.cols
    .flatMap((c) => (c.k === 'val' ? [c] : []))
    .map((c, i): Part => ({ col: { t: 'val', i }, head: upper(c.head || 'ΤΙΜΗ') }));
  const sum = (t: 'kolSum' | 'absSum', text: string, band: string): Part[] =>
    def.totals[t] ? [{ col: { t }, head: text, band }] : [];
  const parts: Part[] = [
    ...(def.totals.total ? [{ col: { t: 'total' } as HkGridCol, head: HEAD_TOTAL }] : []),
    ...states(kolK, BAND_KOL),
    ...sum('kolSum', 'ΣΥΝΟΛΟ ΚΩΛΥΟΜΕΝΩΝ', BAND_KOL),
    ...states(absK, BAND_ABS),
    ...sum('absSum', 'ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ', BAND_ABS),
    ...vals,
    ...(def.totals.avail ? [{ col: { t: 'avail' } as HkGridCol, head: HEAD_AVAIL }] : []),
  ];
  const bands: HkGrid['bands'] = [];
  for (const [i, p] of parts.entries()) {
    const last = bands[bands.length - 1];
    if (!p.band) continue;
    if (last && last.text === p.band && last.from + last.span === i) last.span++;
    else bands.push({ text: p.band, from: i, span: 1 });
  }
  const label = { rank: 'ΒΑΘΜΟΣ', group: 'ΒΑΘΜΟΣ', room: 'ΘΑΛΑΜΟΣ', company: 'ΛΟΧΟΣ / ΙΛΗ' }[def.rows.by];
  return { cols: parts.map((p) => p.col), heads: [label, ...parts.map((p) => p.head)], bands, gone };
}

const leafOf = (label: string, people: HkWho[], names: string[] = [], optional = false): Leaf =>
  ({ label, people, names, ...(optional ? { optional: true as const } : {}) });
const hostedOf = (s: AppState, who: HkWho[]): string[] => {
  const used = new Set(who.flatMap((w) => (w.g ? [w.g] : [])));
  return (guestsOn(s.settings) || []).map(guestRowKey).filter((k) => used.has(k));
};
/**
 * PF.3: the guest men of each hosted series leave the leaf that holds «Στρατιώτες» and get a row of their own right after
 * it (same rule as `withGuestRows` of the app's form). The totals are the same people, so nothing is lost.
 * Without guests (`w.g` is set only then) the leaves come back as they are.
 */
function withGuests(s: AppState, leaves: Leaf[], who: HkWho[]): Leaf[] {
  const keys = hostedOf(s, who);
  if (!keys.length) return leaves;
  const at = leaves.findIndex((l) => l.names.some((n) => itemKey(n) === itemKey(HK_SOLDIERS_ROW)));
  if (at < 0) return leaves;
  const mine = (k: string) => who.filter((w) => w.g === k);
  const guest = (k: string): Leaf => ({
    ...leafOf(guestRowName(readGuestKey(k)!), mine(k), [], true),
    after: HK_SOLDIERS_ROW,
  });
  const home: Leaf = { ...leaves[at], people: leaves[at].people.filter((w) => !w.g) };
  return [...leaves.slice(0, at), home, ...keys.map(guest), ...leaves.slice(at + 1)];
}
/** The people of the row groups of the table. */
function leavesOf(s: AppState, def: HkTableDef, who: HkWho[], rows: string[]): Leaf[] {
  return def.rows.by === 'rank' || def.rows.by === 'group'
    ? withGuests(s, baseLeaves(s, def, who, rows), who)
    : baseLeaves(s, def, who, rows);
}
function baseLeaves(s: AppState, def: HkTableDef, who: HkWho[], rows: string[]): Leaf[] {
  const by = def.rows.by;
  if (by === 'rank') return rankLeaves(s, who, rows);
  if (by === 'group') {
    const used = new Set<string>();
    const make = (label: string, names: string[], optional = false): Leaf =>
      leafOf(
        label,
        who.filter((w) => names.some((n) => itemKey(n) === itemKey(w.row))),
        names,
        optional,
      );
    const own = (def.rows.groups || []).map((g) => {
      // a row listed in two groups counts in the first one only
      const names = g.ranks.filter((r) => !used.has(itemKey(r)));
      for (const r of names) used.add(itemKey(r));
      return make(g.name, names);
    });
    const rest = rows.filter((r) => !used.has(itemKey(r)));
    return [...own, ...(rest.length ? [make('ΛΟΙΠΑ', rest, true)] : [])];
  }
  return by === 'room' ? roomLeaves(s, who) : companyLeaves(who);
}
/** One leaf for each row of `movedRowsOf`; typed cadre numbers and hand cells stay with the first half of a split row. */
function rankLeaves(s: AppState, who: HkWho[], rows: string[]): Leaf[] {
  return rows.map((key) => {
    const row = baseRow(key);
    const mine = peopleOfRow(s.settings.lists, who, rows, key);
    return { ...leafOf(row, mine, key === row ? [row] : []), key };
  });
}
const isSoldier = (w: HkWho): boolean => w.kind === 'soldier';
function roomLeaves(s: AppState, who: HkWho[]): Leaf[] {
  const n = s.settings.rooms?.n ?? 0;
  const found = who.flatMap((w) => (isSoldier(w) && w.p!.room != null ? [w.p!.room] : []));
  const nums = [...new Set([...Array.from({ length: n }, (_, i) => i + 1), ...found])].sort((a, b) => a - b);
  return [
    ...nums.map((r) =>
      leafOf(
        roomWord(s.settings, r),
        who.filter((w) => isSoldier(w) && w.p!.room === r),
      ),
    ),
    leafOf(
      'ΧΩΡΙΣ ΘΑΛΑΜΟ',
      who.filter((w) => isSoldier(w) && w.p!.room == null),
      [],
      true,
    ),
    leafOf(
      'ΣΤΕΛΕΧΗ',
      who.filter((w) => !isSoldier(w)),
      [],
      true,
    ),
  ];
}
function companyLeaves(who: HkWho[]): Leaf[] {
  const sub = (w: HkWho) => (isSoldier(w) ? (w.p!.sub || '').trim() : '');
  const names = new Map<string, string>();
  for (const w of who) if (sub(w) && !names.has(itemKey(sub(w)))) names.set(itemKey(sub(w)), sub(w));
  const keys = [...names.keys()].sort((a, b) => collator.compare(a, b));
  return [
    ...keys.map((k) =>
      leafOf(
        upper(names.get(k)!),
        who.filter((w) => itemKey(sub(w)) === k),
      ),
    ),
    leafOf(
      'ΧΩΡΙΣ ΛΟΧΟ',
      who.filter((w) => isSoldier(w) && !sub(w)),
      [],
      true,
    ),
    leafOf(
      'ΣΤΕΛΕΧΗ',
      who.filter((w) => !isSoldier(w)),
      [],
      true,
    ),
  ];
}
const merge = (label: string, leaves: Leaf[]): Leaf =>
  leafOf(
    label,
    leaves.flatMap((l) => l.people),
    leaves.flatMap((l) => l.names),
  );

/** `SUM(@3.0:@3.4,@3.7)` over the row indexes `at` of sheet column `c`. */
function sumText(c: number, at: number[]): string {
  const runs: [number, number][] = [];
  for (const j of [...at].sort((a, b) => a - b)) {
    const r = runs[runs.length - 1];
    if (r && r[1] + 1 === j) r[1] = j;
    else runs.push([j, j]);
  }
  return 'SUM(' + runs.map(([a, b]) => '@' + c + '.' + a + (b > a ? ':@' + c + '.' + b : '')).join(',') + ')';
}
/** The formula words of the cells of a row (`sumOf` = a total row adds those rows); null = the number stays. */
function formulasOf(
  cols: HkGridCol[],
  chosen: Set<string>,
  keys: { kol: string[]; abs: string[] },
): (sumOf: number[] | undefined, j: number) => (string | null)[] {
  const col = (t: HkGridCol['t']): number => cols.findIndex((c) => c.t === t) + 1;
  /** A SUM over the chosen columns of the band, only when EVERY state of the band is a column (else the number stays). */
  const bandSum = (band: string[], j: number): string | null => {
    const at = cols.flatMap((c, i) => (c.t === 'state' && band.includes(c.key) ? [i + 1] : []));
    return at.length && band.every((k) => chosen.has(k))
      ? 'SUM(@' + Math.min(...at) + '.' + j + ':@' + Math.max(...at) + '.' + j + ')'
      : null;
  };
  return (sumOf, j) =>
    cols.map((c, i) => {
      if (sumOf) return sumOf.length ? sumText(i + 1, sumOf) : null;
      if (c.t === 'kolSum') return bandSum(keys.kol, j);
      if (c.t === 'absSum') return bandSum(keys.abs, j);
      return c.t === 'avail' && col('total') && col('absSum') && bandSum(keys.abs, j)
        ? '@' + col('total') + '.' + j + '-@' + col('absSum') + '.' + j
        : null;
    });
}
/** One row of the table before its numbers: the people, and for a total row the leaves it adds. */
interface Item {
  leaf: Leaf;
  total?: true;
  from?: Leaf[];
}
/** The rows in paper order: with rank rows the three sums after the officers, the NCOs and the other ranks; then the grand total. */
function itemsOf(
  def: HkTableDef,
  rowsOf: HkRows,
  leaves: Leaf[],
  size: (l: Leaf) => number,
): Item[] {
  const shown = (ls: Leaf[]): Leaf[] =>
    ls.filter((l) => (l.optional ? l.people.length > 0 : !(def.rows.hideEmpty && size(l) === 0)));
  const items: Item[] = [];
  const add = (ls: Leaf[]) => items.push(...shown(ls).map((leaf) => ({ leaf })));
  const addSum = (label: string, ls: Leaf[]) => {
    if (def.totals.rowSums) items.push({ leaf: merge(label, ls), total: true, from: shown(ls) });
  };
  if (def.rows.by === 'rank') {
    const cut = rowsOf.nco.findIndex((r) => itemKey(r) === itemKey('Δεκανείς')) + 1;
    const pick = (names: string[]) =>
      leaves.filter((l) => names.includes(l.key ?? l.label) || (!!l.after && names.includes(l.after)));
    const groups: [string, Leaf[]][] = [
      ['ΣΥΝ. ΑΞΚΩΝ', pick(rowsOf.off)],
      ['ΣΥΝ. ΥΠΑΞΚΩΝ', pick(rowsOf.nco.slice(0, cut))],
      ['ΣΥΝ. ΟΠΛΙΤΩΝ', pick(rowsOf.nco.slice(cut))],
    ];
    for (const [label, ls] of groups) {
      add(ls);
      addSum(label, ls);
    }
    add(pick(rowsOf.civ));
  } else add(leaves);
  items.push({ leaf: merge('ΓΕΝΙΚΟ ΣΥΝΟΛΟ', leaves), total: true });
  return items;
}

/**
 * The table of `def` on `day`.
 * @param def a definition read by `readHkTable`
 * @returns the grid; nothing is thrown (a state that is no column of the ΗΚΑΙ any more is in `check.gone` and has no column)
 * @see test/pc6d-hk-table.test.ts
 */
export function hkTableGrid(s: AppState, def: HkTableDef, day: ISODate): HkGrid {
  const lists = s.settings.lists;
  const cls = hkaiClassify(s, day);
  const all = def.who === 'all';
  const who = cls.who.filter((w) => all || isSoldier(w));
  const plan = planOf(s, def);
  const kolK = kolKeysOf(lists).filter((k) => k !== 'bl'),
    absK = absKeysOf(lists);
  const tests = def.cols.flatMap((c) => (c.k === 'val' ? [hkValueTest(s, day, c.val)] : []));
  const chosen = new Set(plan.cols.flatMap((c) => (c.t === 'state' ? [c.key] : [])));

  /** The numbers of a group of people: the typed cadre numbers and the hand-written cells of its ΗΚΑΙ rows count with `who: 'all'`. */
  const tally = (l: Leaf) => {
    const by: Record<string, number> = {};
    for (const w of l.people) if (w.col) by[w.col] = (by[w.col] || 0) + 1;
    let n = l.people.length;
    if (all)
      for (const r of l.names) {
        n += cls.fixed[r] || 0;
        for (const [k, v] of Object.entries(cls.manual[r] || {})) if (v) by[k] = (by[k] || 0) + v;
      }
    const sum = (keys: string[]) => keys.reduce((a, k) => a + (by[k] || 0), 0);
    return { n, by, kol: sum(kolK), abs: sum(absK), vals: tests.map((t) => l.people.filter(t).length) };
  };
  const cellsOf = (l: Leaf): (number | null)[] => {
    const t = tally(l);
    return plan.cols.map((c) => {
      if (c.t === 'total') return t.n;
      if (c.t === 'state') return t.by[c.key] || null;
      if (c.t === 'kolSum') return t.kol;
      if (c.t === 'absSum') return t.abs;
      if (c.t === 'val') return t.vals[c.i] || null;
      return t.n - t.abs;
    });
  };

  const rowsOf = movedRowsOf(s, def.rows.by, who, all ? cls.fixed : {});
  const leaves = leavesOf(s, def, who, [...rowsOf.off, ...rowsOf.nco, ...rowsOf.civ]);
  // a row with no person can still hold hand-written cells: it is empty only when every number is 0
  const size = (l: Leaf): number => {
    const t = tally(l);
    return t.n + t.kol + t.abs;
  };
  const items = itemsOf(def, rowsOf, leaves, size);
  const index = new Map(items.map((it, j) => [it.leaf, j]));
  const covered = new Set(items.flatMap((it) => it.from || []));
  // ΓΕΝΙΚΟ ΣΥΝΟΛΟ adds the sum rows and the rows no sum row has (the civilians), else every row
  const top = items.flatMap((it, j) => (it.total ? (it.from ? [j] : []) : covered.has(it.leaf) ? [] : [j]));

  const formulas = formulasOf(plan.cols, chosen, { kol: kolK, abs: absK });
  const rows = items.map((it, j): HkGridRow => {
    const sumOf = it.from ? it.from.map((l) => index.get(l)!) : it.total ? top : undefined;
    return {
      label: it.leaf.label,
      cells: cellsOf(it.leaf),
      ...(it.total ? { total: true as const } : {}),
      ...(sumOf ? { sumOf } : {}),
      ...(def.totals.formulas ? { f: formulas(sumOf, j) } : {}),
    };
  });

  const missing = [...kolK, ...absK]
    .filter((k) => !chosen.has(k))
    .flatMap((k) => {
      const n = who.filter((w) => w.col === k).length;
      return n ? [{ col: k, name: hkColLabelS(k, { lists, hkai: s.settings.hkai }), n }] : [];
    });
  const counted = leaves.reduce((a, l) => a + l.people.length, 0);
  const lost = def.cols.flatMap((c) => (c.k === 'val' && hkValueGone(s, c.val) ? [c.head || 'ΤΙΜΗ'] : []));
  const check = { counted, people: who.length, missing, gone: plan.gone, lost };
  return { bands: plan.bands, heads: plan.heads, cols: plan.cols, rows, check };
}
