// Which columns a formula can use here, why an own column cannot be shown, and what an own column says about itself.
//
// Purpose: `termCols`, `ownError`, `ownText`.
// Does NOT: list the catalogue (the texts are passed in) or compute a value.
// Owner layer: core/tableview/own (pure).
// Why: the screen offers only the columns the engine accepts, and both say no with the same words.
// Covering test: test/tableview-own.test.ts.
import { fitsCount } from '../count';
import { fitsRow } from '../things/catalogue';
import type { ColText, CountWho, RowSpec } from '../types';
import type { OwnCol } from './types';
import { formulaWords } from './words';
import { colsIn } from './walk';

type Row = RowSpec['by'];

const NO_PAGE_TEXT = 'Είναι δική σου στήλη';
const SECTION = 'Δικές μου στήλες';

/** A number or a yes/no that is not a date. */
const isTerm = (t: ColText): boolean => (t.val === 'num' || t.val === 'set') && !t.date;

/** The columns a formula can name in a table with these rows. `all` = «Όλη η Μονάδα». */
export const termCols = (texts: ColText[], row: RowSpec, all = false, count?: CountWho): ColText[] =>
  texts.filter((t) => isTerm(t) && fitsRow(t, row) && fitsCount(t, count) && !(all && t.local));

/** Why the column `t` cannot be a term here, or ''. */
function termWhy(t: ColText | undefined, row: RowSpec, all: boolean, count?: CountWho): string {
  if (!t) return 'μια στήλη που χρειάζεται δεν υπάρχει πια';
  if (!isTerm(t)) return 'η «' + t.name + '» δεν είναι αριθμός';
  if (!fitsRow(t, row)) return 'η «' + t.name + '» δεν μπαίνει σε αυτές τις γραμμές';
  if (!fitsCount(t, count)) return 'η «' + t.name + '» δεν μετρά στελέχη';
  return all && t.local ? 'η «' + t.name + '» υπάρχει μόνο σε ένα γραφείο' : '';
}

/** Why the own column cannot be used in this table, or null. */
export function ownError(col: OwnCol, texts: ColText[], row: RowSpec, all = false, count?: CountWho): string | null {
  const byId = new Map(texts.map((t) => [t.id, t]));
  const why = colsIn(col.f)
    .map((id) => termWhy(byId.get(id), row, all, count))
    .find((w) => w);
  return why ? 'Η στήλη «' + col.name + '» δεν βγαίνει: ' + why : null;
}

const ROWS: Row[] = ['day', 'person', 'group', 'office'];

/** The rows an own column fits: of one thing when its columns are of a thing, else the kinds that all of them fit. */
const fitOf = (used: ColText[]): Pick<ColText, 'rows' | 'of'> =>
  used[0]?.of
    ? { rows: ['thing'], of: used[0].of }
    : { rows: ROWS.filter((r) => used.every((t) => t.rows.includes(r))) };

/** What the screen reads about an own column. It never opens a list of people. */
export function ownText(col: OwnCol, texts: ColText[]): ColText {
  const ids = new Set(colsIn(col.f));
  const used = texts.filter((t) => ids.has(t.id));
  const words = formulaWords(col.f, texts);
  const shape = used.some((t) => t.shape === 'period')
    ? 'period'
    : used.some((t) => t.shape === 'day')
      ? 'day'
      : 'fact';
  return {
    id: col.id,
    name: col.name,
    section: SECTION,
    shape,
    val: 'num',
    means: col.say || words,
    how: words,
    page: { none: NO_PAGE_TEXT },
    clock: used.some((t) => t.clock),
    dec: col.dec,
    total: 'none',
    ...fitOf(used),
    ...(col.show === 'pct' ? { pct: true as const } : {}),
    ...(used.some((t) => t.local) ? { local: true as const } : {}),
    ...(used.some((t) => t.now) ? { now: true as const } : {}),
    ...(used.every((t) => t.cadre) ? { cadre: true as const } : {}),
  };
}
