// Έντυπα: the start values of a form on the form page, and how the tables of a form follow the tables of a
// template the app makes.
// Purpose: `Mode`, `blankReport`, `colsFrom`, `syncMore`, `deep`.
// Does NOT: hold the rules of the tables (core/reports) or touch React.
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts with the same logic.
// Covering test: test/rep-page.test.ts, test/reports-tables.test.ts.
import type { TplInspect } from '../../../../shared/api';
import {
  blankN,
  defaultPick,
  newTable,
  pickForKind,
  type BuildTable,
  type RepCol,
  type RepTable,
  type Report,
} from '../../../../shared/reports';
import { recColOpts } from '../../../../core/reports/recTable';
import { uid } from './text';

/** Where the template of a form comes from: a file of the user (`upload`) or made by the app (`build`). */
export type Mode = 'upload' | 'build';

/** A copy of plain data (settings JSON) that shares nothing with the original; keys with no value are dropped. */
export const deep = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** A new form with nothing chosen: soldiers, everybody, by name, for today, to a file. */
export const blankReport = (): Report => ({
  id: uid(),
  name: '',
  tpl: '',
  kind: 'people',
  sheet: '',
  head: 1,
  cols: [],
  cells: [],
  pick: defaultPick(),
  sort: 'name',
  day: 'today',
  out: 'file',
});

/** The columns of a form from the headings the app recognised in a template. */
export const colsFrom = (insp: TplInspect): RepCol[] =>
  insp.headers.flatMap((h) => {
    if (!h.f) return [];
    const o = recColOpts(h.f);
    return [{ c: h.c, f: h.f, h: h.text, ...(o ? { o } : {}) }];
  });

/**
 * «Φτιάξ' το εδώ»: the tables 2, 3… of the form (who, order) follow the tables of the template (kind, title).
 * A «Κενός πίνακας» (to it or back from it): who is in follows the kind, and the rows are the `nrows` of the template.
 */
export const syncMore = (more: RepTable[] | undefined, bm: BuildTable[] | undefined): RepTable[] | undefined => {
  const out = (bm || []).map((t) => {
    const x = more?.find((m) => m.id === t.id);
    const base =
      x && x.kind !== t.kind && (x.kind === 'blank' || t.kind === 'blank')
        ? { ...x, ...pickForKind(x.kind, x.pick, x.sort, t.kind) }
        : x || newTable(t.kind, t.id);
    const nr =
      t.kind === 'blank' && t.nrows != null
        ? { pick: { ...base.pick, mode: 'all' as const, n: blankN(t.nrows, t.src) } }
        : {};
    const { src: _s, ...b2 } = base;
    const sr = t.kind === 'blank' && t.src ? { src: t.src } : {}; // rows from a filter of the blank table
    return x ? { ...b2, ...nr, ...sr, title: t.title, kind: t.kind } : { ...b2, ...nr, ...sr, title: t.title };
  });
  return out.length ? out : undefined;
};
