// Who a table counts: the soldiers (as always), the cadre, or both.
//
// Purpose: `CADRE_RULES` (the columns that can count the cadre, and how), `fitsCount`, `countWhy` (why a table cannot
//   choose), `countLine` and `notText` (the words about who is counted).
// Does NOT: count anything (countPeople.ts) or draw.
// Owner layer: core/tableview (pure).
// Why: one list says which columns have cadre data; a column with none gets no rule, the app invents no number.
// Covering test: test/tableview-count.test.ts.
import { cadrePageOf } from '../cadre/cadrePage';
import type { CadreMember } from '../cadre/cadreDay';
import { dutyIndex } from '../cadre/dutyCount';
import { noBedList, noLockerList } from '../rooms/coverage';
import { roomIndex } from '../rooms/roomIndex';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { itemKey } from '../people/ranks';
import type { ColText, CountWho, TableDef } from './types';

/** Is the cadre member counted by the column on day `d`? */
export type CadreRule = (m: CadreMember, s: AppState, d: ISODate) => boolean;

const inColumn =
  (col: string): CadreRule =>
  (m) =>
    m.col === col;

const has =
  (refs: (s: AppState) => { has: (who: `c:${string}`) => boolean }): CadreRule =>
  (m, s) =>
    refs(s).has(`c:${m.c.id}`);

const listed = (list: (s: AppState) => string[]): CadreRule => has((s) => new Set(list(s)));

/**
 * The rules by column id. «Παρόντες», «Κωλυόμενοι» and «Απόντες» are the numbers of «Δύναμη › Στελέχη»; a status is
 * the column of the daily report that the cadre absence writes. No rule for ADK and AGN: the cadre have one kind for
 * both.
 */
export const CADRE_RULES: Readonly<Record<string, CadreRule>> = {
  'str.total': () => true,
  'str.present': (m) => m.kind === 'present' || m.kind === 'ey',
  'str.kol': (m) => m.kind === 'kol',
  'str.away': (m) => m.kind === 'away',
  'str.inside': (m) => m.kind !== 'away',
  'duty.men': (m, s, d) => !!dutyIndex(s).get(m.c.id)?.get(d),
  'cat.abs': (m) => !!m.col && cadrePageOf(m.col) === 'leave',
  'cat.med': inColumn('ey'),
  'st.APS': inColumn('allh'),
  'st.PUN': inColumn('tim'),
  'st.NOS': inColumn('nos'),
  'st.EY': inColumn('ey'),
  'st.SICK': inColumn('an'),
  'plan.bed': has((s) => roomIndex(s).bedOf),
  'plan.nobed': listed(noBedList),
  'plan.nolocker': listed(noLockerList),
  'plan.shared': (m, s) =>
    !!roomIndex(s)
      .lockersOf.get(`c:${m.c.id}`)
      ?.some((d) => d.live.length > 1),
};

/** A penalty of one kind (`pun:<key>`): the cadre member counted by «Ποινή» whose penalty of the day has that kind. */
const punKind =
  (key: string): CadreRule =>
  (m, s, d) =>
    m.col === 'tim' &&
    (s.cadreAbs || []).some(
      (a) => a.cid === m.c.id && a.from <= d && d <= a.to && !!a.pun?.kind && itemKey(a.pun.kind) === key,
    );

const PUN_COL = 'pun:';

/** The rule of a column; undefined when it cannot count the cadre. */
export const cadreRuleOf = (colId: string): CadreRule | undefined =>
  CADRE_RULES[colId] ?? (colId.startsWith(PUN_COL) ? punKind(colId.slice(PUN_COL.length)) : undefined);

/** True when the column can stand in a table that counts `count` (missing = soldiers: every column). */
export const fitsCount = (col: Pick<ColText, 'cadre'>, count?: CountWho): boolean => !count || !!col.cadre;

/** Why this table cannot choose who is counted (for a closed control), or null when it can. */
export function countWhy(def: Pick<TableDef, 'row' | 'who'>): string | null {
  if (def.row.by === 'person') return 'Σε γραμμές στρατιωτών μετρούν μόνο στρατιώτες';
  if (def.row.by === 'thing') return 'Σε αυτές τις γραμμές δεν διαλέγεις ποιοι μετράνε';
  return def.who?.length ? 'Τα φίλτρα κοιτούν στοιχεία στρατιωτών: βγάλε τα φίλτρα για να μετρούν και στελέχη' : null;
}

/** Why the table cannot be made with its `count`, or null. */
export function countError(
  def: Pick<TableDef, 'row' | 'who' | 'count'>,
  cols: Pick<ColText, 'cadre' | 'name'>[],
): string | null {
  if (!def.count) return null;
  const bad = cols.find((c) => !fitsCount(c, def.count));
  return countWhy(def) ?? (bad ? 'Η στήλη «' + bad.name + '» δεν μετρά στελέχη' : null);
}

/** The line under the title of a paper; '' for soldiers only, as before. */
export const countLine = (count?: CountWho): string =>
  count === 'all' ? 'Μετράνε: στρατιώτες και στελέχη' : count === 'cadre' ? 'Μετράνε: στελέχη' : '';

const CADRE_OUT = /^Τα στελέχη(\. | και |$)/;

/** The «Δεν μετρά» text of a column: when the cadre are counted it does not say that they are left out. */
export function notText(col: Pick<ColText, 'not' | 'cadre'>, count?: CountWho): string {
  const not = col.not ?? '';
  if (!count || !col.cadre || !CADRE_OUT.test(not)) return not;
  const rest = not.replace(CADRE_OUT, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}
