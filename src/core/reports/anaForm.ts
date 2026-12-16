// A table of «Αναλύσεις» put into a form of «Έντυπα»: the forms that can take it, the new form, and the form with one table more.
//
// Purpose: `anaTargets` (the own forms the app makes that can hold the table, and how many cannot and why), `anaNewForm` (a new form
//   whose first table is the table of the analysis) and `anaAdd` (one more table in a saved form). They give the options of
//   the template (`BuildOpts`) and the form (`Report`) for the same two commands the form page uses: `repBuild` and one
//   `setSettings`.
// Does NOT: write the template (main `repBuild`), save, run the engine (anaResolve.ts does, on the day of the paper) or draw.
// Owner layer: core/reports (pure). Why: the table is a «Κενός πίνακας» of the form builder with the heads of the analysis; the
//   cells are filled when the paper is made. A form on the user's own Excel file is never changed: the app does not rewrite the
//   file of the user (rule 1), so such a form is not offered.
// Covering test: test/analytics-paper.test.ts.
import { upper } from '../lib/text';
import type { AnaTable } from '../analytics/anaTable';
import { FOLLOW_DEFAULT } from '../forms/docHead';
import type { BuildCol, BuildOpts, BuildTable, RepTpl, Report } from '../model/reportTypes';
import { withBuilt, type BuiltOut } from './builder';
import { defaultPick, newTable, pickForKind } from './picks';

/** The forms that take the table, and how many do not (the dialog says why). */
export interface AnaTargets {
  forms: Report[];
  /** Forms on a file of the user. */
  onFile: number;
  /** Forms with no people table (numbers only), or that write a sheet into another Excel. */
  other: number;
}
/** The forms made by the app that can take one more table. */
export function anaTargets(reports: readonly Report[], tpls: readonly RepTpl[]): AnaTargets {
  const out: AnaTargets = { forms: [], onFile: 0, other: 0 };
  for (const r of reports) {
    const built = tpls.find((t) => t.id === r.tpl)?.built;
    if (!built) out.onFile++;
    else if (built.nopeople || r.out === 'sheet') out.other++;
    else out.forms.push(r);
  }
  return out;
}

const colsOf = (heads: readonly string[]): BuildCol[] =>
  heads.map((h) => ({ f: 'col', h: h.trim() || ' ', w: 'auto' as const }));

/** The options of a NEW form: the title and the table of the analysis (one empty row, the cells come when the paper is made). */
export function anaNewOpts(a: AnaTable, heads: readonly string[]): BuildOpts {
  return {
    title: upper(a.name),
    cols: colsOf(heads),
    head: true,
    date: true,
    sig: 'list',
    land: heads.length > 6,
    sz: 11,
    fill: 'gray',
    nrows: 1,
  };
}
/** The first form that holds the table: `id` and the `hdId` that follows the ★ header (like every new form). */
export function anaNewForm(a: AnaTable, id: string): Report {
  return {
    id,
    name: a.name,
    tpl: '',
    kind: 'blank',
    sheet: '',
    head: 1,
    cols: [],
    cells: [],
    ...pickForKind('people', defaultPick(), 'name', 'blank'),
    split: 'none',
    day: 'today',
    out: 'file',
    hdId: FOLLOW_DEFAULT,
    ana: a,
  };
}
/** The form made by `repBuild` for a new form: its places and the id of its template. */
export const anaNewBuilt = (r: Report, b: BuiltOut, o: BuildOpts, tpl: string): Report => ({
  ...withBuilt(r, b, o),
  tpl,
});

/** The options and the form after table `id` is added: below the tables the form has. */
export function anaAdd(
  r: Report,
  built: BuildOpts,
  a: AnaTable,
  heads: readonly string[],
  id: string,
): { form: Report; build: BuildOpts } {
  const table: BuildTable = { id, title: a.name, kind: 'blank', cols: colsOf(heads), nrows: 1 };
  const more = newTable('blank', id);
  return {
    build: { ...built, more: [...(built.more || []), table] },
    form: { ...r, more: [...(r.more || []), { ...more, title: a.name, ana: a }] },
  };
}
