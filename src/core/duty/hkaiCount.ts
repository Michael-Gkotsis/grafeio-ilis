// ΗΚΑΙ count (Κ-17): every person in exactly one column of the form.
//
// Purpose: `hkaiCounts`, `HkaiRow`, `Hkai`, `HK_MANUAL` (columns written by hand). Re-exports the ΗΚΑΙ columns and rows
//   that rules.ts used to export.
// Does NOT: read the form from Excel or write it (exports.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: Absent first, then duty, ΕΥ, penalty; the posts do not count in the ΗΚΑΙ (Michael, 13/10).
// Covering tests: test/hkai.test.ts, test/hkai-auto.test.ts, test/golden-outputs.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { cadreAbsOn, hkColOk, hkRankOf, rosterCol } from './indexes';
import { type DutyCol, dutyColsOn, soldierCol } from './kolyomenoi';
import { DEFAULT_HK_TIME, hkMin, notLeftYet, statusesFrom } from './statuses';
import { hkOutDay } from '../people/leaveGroup';
import { notYet } from '../people/leaving';
import type { Cadre } from '../model/cadreRecord';
import type { Person } from '../model/person';
import type { UserLists } from '../model/lists';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { HK_SOLDIERS_ROW, absKeysOf, hkRowList, isAbsCol, isKolCol, kolKeysOf } from '../people/hkRows';
import { cadreAbsOf, live } from '../people/kinds';
import { cadreRowOf, hasRankSides, isMoved } from '../people/rankSide';
import { guestRowKey, guestRowName, splitOf } from '../esso/guestSplit';
export { HK_K, HK_A, HK_OFFICERS, HK_NCO } from '../people/hkRows';

/** One ΗΚΑΙ row: `n` people, `attached` of them attached, `c` the people per column. */
export interface HkaiRow {
  n: number;
  attached: number;
  c: Record<string, number>;
} // c.ab = μισθοτροφοδοτηθέντες (by hand only)

/** The ΗΚΑΙ columns that do not come from the app and are written by hand. */
export const HK_MANUAL: [string, string][] = [
  ['os', 'Ο/Σ'],
  ['sid', 'Σιδ.'],
  ['kin', 'Κίν.'],
  ['eid', 'Ειδ.άδ.'],
  ['prat', 'Πρατ.'],
  ['adik', 'Αδικ.'],
  ['fp', 'Φ.Πορ.'],
  ['fyl', 'Φυλ.'],
  ['apal', 'Απαλ.'],
  ['ekp', 'Εκπ.'],
  ['allh', 'Άλλη Μ.'],
  ['ab', 'Μισθοτρ.'],
];

/**
 * The ΗΚΑΙ count of a day. `cadre`: the cadre members per column (Στελέχη tab), so that they appear by name like the
 * soldiers.
 */
export interface Hkai {
  cols: Record<string, Person[]>;
  cadre: Record<string, Cadre[]>;
  rank: Record<string, HkaiRow>;
  /**
   * PD.2c1: the guest soldiers of each hosted series, by the label of its row («Στρατιώτες ΕΣΣΟ 2026 Δ΄»). They are ALSO
   * counted in `rank['Στρατιώτες']`. Absent unless the unit has a guest in strength (`splitOf`).
   */
  guest?: Record<string, HkaiRow>;
  /**
   * PR 3 «Μετρά ως»: for each row, the people whose rank counts in the other group. They are ALSO counted in `rank[row]`.
   * Absent unless somebody is moved.
   */
  moved?: Record<string, HkaiRow>;
  noCol: { p: Person; kind: string }[];
  kol: number;
  apo: number;
  total: number;
  avail: number;
  guardsN: number;
  soldiers: number;
  cadreN: number;
}

/**
 * The ΗΚΑΙ column of a cadre member on a day: his written status, then the roster of the duties of the cadre, else the post
 * of the day in Υπηρεσίες for ΕΠΟΠ/ΟΒΑ with duties (an exemption only by hand).
 */
function cadreColumn(s: AppState, c: Cadre, date: ISODate, onDuty: Map<number, DutyCol>): string | undefined {
  const a = cadreAbsOn(s, c.id, date);
  const dk = c.pid != null ? onDuty.get(c.pid) : undefined;
  return (a && cadreAbsOf(a.kind, s.settings.lists)?.[2]) || rosterCol(s, c.id, date) || dk?.col;
}

/** One person of the ΗΚΑΙ: the row and the column he counts in (`col` null = nowhere). */
export interface HkWho {
  kind: 'soldier' | 'cadre';
  p?: Person;
  c?: Cadre;
  row: string;
  col: string | null;
  attached: boolean;
  origin: string;
  rank: string;
  /** PF.3: the key of the hosted series (`guestRowKey`) of a guest man in «Στρατιώτες»; missing for everybody else and for a unit with no guests. */
  g?: string;
}
/** The classification of a day: who is in which row and column at the ΗΚΑΙ time. */
export interface HkClass {
  who: HkWho[];
  rows: string[];
  /** All the absent columns, base and own (the «Διαθέσιμοι» of the adaptive engine takes them away). */
  absKeys: string[];
  fixed: Record<string, number>;
  manual: Record<string, Record<string, number>>;
  noCol: { p: Person; kind: string }[];
}

/**
 * The cadre half of `hkaiClassify`: every active member with his ΗΚΑΙ row and column on `date` (`col` null = counts in no
 * column = present). Split out so a screen can count the cadre of many days without classifying the soldiers (PA.3).
 * @param onDuty `dutyColsOn(s, date)`
 * @see test/pa3-cadre-strength.test.ts
 */
export function cadreClassify(s: AppState, date: ISODate, onDuty: Map<number, DutyCol>): HkWho[] {
  const lists = s.settings.lists;
  // status of a cadre member = a ΗΚΑΙ column: in the κωλυόμενοι (duty, ΕΥ…) or in the absent (leaves…)
  return (s.cadreList || [])
    .filter((c) => c.active)
    .map((c): HkWho => {
      const row = cadreRowOf(lists, c);
      const col = cadreColumn(s, c, date, onDuty);
      return {
        kind: 'cadre',
        c,
        row,
        col: col ? hkColOk(col, lists) : null,
        attached: false,
        origin: c.origin || '',
        rank: c.rank,
      };
    });
}

/**
 * Who is in which row and which column of the ΗΚΑΙ at the ΗΚΑΙ time: ONE classification, shared by `hkaiCounts` (the
 * numbers of the bundled form) and the adaptive rule engine (core/excel-in/hkRules.ts).
 * @see test/hkai.test.ts
 */
export function hkaiClassify(s: AppState, date: ISODate): HkClass {
  const onDuty = dutyColsOn(s, date);
  const cl = (s.cadreList || []).filter((c) => c.active);
  const lists = s.settings.lists;
  const rows = hkRowList(lists);
  const fixed: Record<string, number> = {};
  for (const r of rows) fixed[r] = cl.length ? 0 : s.settings.cadre[r] || 0;
  const who: HkWho[] = cadreClassify(s, date, onDuty);
  const at = hkMin(s.rules);
  const noCol: { p: Person; kind: string }[] = [];
  const nc: Status[] = [];
  const split = splitOf(s);
  // PR 2.1: a man who left after the ΗΚΑΙ time still counts on the day he left (`hkOutDay`)
  const hkTime = s.rules?.hkTime || DEFAULT_HK_TIME;
  const counted = s.people.filter(
    (p) =>
      (p.active && !notYet(p, date)) ||
      (!p.active && !!p.outAt && (hkOutDay(p, hkTime) ?? '') > date && !notYet(p, date)),
  );
  for (const p of counted) {
    const row = hkRankOf(p.rank, s.settings.lists, p.origin);
    // returned by the ΗΚΑΙ time: present (Michael, 18/10); leaves after it: present until he leaves (Michael, 1/11)
    nc.length = 0;
    const col = soldierCol(
      s,
      notLeftYet(statusesFrom(live(s), p.id, date, at), date, at),
      onDuty.get(p.id),
      date,
      at,
      nc,
    );
    if (nc.length) noCol.push({ p, kind: upper(nc[0].kind || '') });
    const g = split && row === HK_SOLDIERS_ROW ? split.of.get(p.id) : undefined;
    who.push({
      kind: 'soldier',
      p,
      row,
      col,
      attached: !!p.attached,
      origin: p.origin || '',
      rank: p.rank,
      ...(g ? { g: guestRowKey(g) } : {}),
    });
  }
  return { who, rows, absKeys: absKeysOf(lists), fixed, manual: s.hkaiManual?.[date]?.cells || {}, noCol };
}

/** Row → the numbers of the people whose rank counts in the other group; undefined when nobody is moved. */
export function movedOf(lists: UserLists | undefined, who: HkWho[]): Record<string, HkaiRow> | undefined {
  if (!hasRankSides(lists)) return undefined;
  const out: Record<string, HkaiRow> = {};
  for (const w of who.filter((x) => isMoved(lists, x))) {
    const row = (out[w.row] ||= { n: 0, attached: 0, c: {} });
    row.n++;
    if (w.attached) row.attached++;
    if (w.col) row.c[w.col] = (row.c[w.col] || 0) + 1;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * The ΗΚΑΙ count of a day (Κ-17): every person is counted in ONE column: first absence, then duty, ΕΥ, penalty. The
 * posts do not count in the ΗΚΑΙ; the Ο/Σ column is written by hand.
 * @decision Michael 13/10: the posts do not count in the ΗΚΑΙ.
 */
export function hkaiCounts(s: AppState, date: ISODate): Hkai {
  const cls = hkaiClassify(s, date);
  const cols: Record<string, Person[]> = {};
  const lists = s.settings.lists,
    kolK = kolKeysOf(lists),
    absK = absKeysOf(lists);
  [...kolK, ...absK].forEach((k) => (cols[k] = []));
  const rank: Record<string, HkaiRow> = {};
  const cl = (s.cadreList || []).filter((c) => c.active);
  cls.rows.forEach((r) => (rank[r] = { n: cls.fixed[r], attached: 0, c: {} }));
  const split = splitOf(s);
  const guest: Record<string, HkaiRow> | undefined = split ? {} : undefined;
  if (split) for (const g of split.series) guest![guestRowName(g)] = { n: 0, attached: 0, c: {} };
  let cadreKol = 0;
  let cadreAway = 0;
  let soldiers = 0;
  const cadreCols: Record<string, Cadre[]> = {};
  for (const w of cls.who) {
    rank[w.row].n++;
    if (w.kind === 'cadre') {
      if (!w.col) continue;
      rank[w.row].c[w.col] = (rank[w.row].c[w.col] || 0) + 1;
      (cadreCols[w.col] ||= []).push(w.c!);
      if (isKolCol(w.col, lists)) cadreKol++;
      else cadreAway++;
    } else {
      soldiers++;
      const gr = split && w.row === HK_SOLDIERS_ROW ? split.of.get(w.p!.id) : undefined;
      const mine = gr ? guest![guestRowName(gr)] : undefined;
      if (mine) mine.n++;
      if (w.attached) {
        rank[w.row].attached++;
        if (mine) mine.attached++;
      }
      if (w.col) {
        cols[w.col].push(w.p!);
        rank[w.row].c[w.col] = (rank[w.row].c[w.col] || 0) + 1;
        if (mine) mine.c[w.col] = (mine.c[w.col] || 0) + 1;
      }
    }
  }
  let kol = kolK.reduce((a, k) => a + cols[k].length, 0) + cadreKol,
    apo = absK.reduce((a, k) => a + cols[k].length, 0) + cadreAway;
  // whatever the user writes by hand (σιδηρουργείο, πρατήριο, φυλάκια, αποσπασμένοι…, μισθοτροφοδοτηθέντες «ab»)
  const man = cls.manual;
  for (const r of Object.keys(man)) {
    if (!rank[r]) continue;
    for (const [k, v] of Object.entries(man[r])) {
      if (!v) continue;
      rank[r].c[k] = (rank[r].c[k] || 0) + v;
      if (isKolCol(k, lists)) kol += v;
      else if (isAbsCol(k, lists)) apo += v;
    }
  }
  const moved = movedOf(lists, cls.who);
  const cadre = cl.length || hkRowList(lists).reduce((a, r) => a + (s.settings.cadre[r] || 0), 0);
  return {
    cols,
    cadre: cadreCols,
    rank,
    ...(guest ? { guest } : {}),
    ...(moved ? { moved } : {}),
    noCol: cls.noCol,
    kol,
    apo,
    total: soldiers + cadre,
    avail: soldiers + cadre - apo,
    guardsN: Object.keys(s.guards[date] || {}).length,
    soldiers,
    cadreN: cadre,
  };
}
