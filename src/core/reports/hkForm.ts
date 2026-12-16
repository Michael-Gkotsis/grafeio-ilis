// A new paper of «Έντυπα» that holds a «ΗΚΑΙ» table: the options of its template and the form (PC.6d1).
//
// Purpose: `newHkReport(s, def, o)` gives `{ form, build }` = the `Report` whose first table is the table of `def` and the
//   `BuildOpts` of its template (the heads and the bands from the grid of the day). They go through the two commands the form page
//   already uses (`repBuild`, then one `setSettings`).
// Does NOT: write the template (main `repBuild`), save, count (hkTable.ts, hkResolve.ts) or draw. The window «Νέα ΗΚΑΙ» (renderer/pages/hkai, PC.6d2) calls it.
// Owner layer: core/reports (pure). Why: the table is a «Κενός πίνακας» of the form builder, so the header of the document, the
//   title, the signatures, the print window and «Τα χαρτιά της μέρας» work as for every own paper. The signatures are the ones of
//   Ρυθμίσεις › Υπογραφές › Έντυπα (`sig: 'list'`, no own list): there is no reader of the signatures of the app's ΗΚΑΙ that a
//   new paper may share, and a wrong name under a paper is worse than the settings the user already keeps for every own form.
// Covering test: test/pc6d-hk-paper.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { FOLLOW_DEFAULT } from '../forms/docHead';
import { hkTableGrid } from '../hkai/hkTable';
import { readHkTable, type HkTableDef } from '../hkai/hkTableDef';
import type { AppState } from '../model/state';
import type { BuildCol, BuildOpts, Report } from '../model/reportTypes';
import { pickForKind, defaultPick } from './picks';

/** What the user chose for the paper besides the table. */
export interface HkNewOpts {
  /** The id of the new form. */
  id: string;
  /** The name of the paper («ΗΚΑΙ ΑΣΚΗΣΗΣ»); empty = the word of the paper. */
  name: string;
  /** A day for the heads of the columns (they follow the lists of the unit on that day). */
  day: ISODate;
  /** A4 landscape (default: yes with more than 6 columns). */
  land?: boolean;
}
/** The longest name of a paper. */
export const HK_NAME_MAX = 60;

/** The columns of the template: a heading and, over the prevented and absent columns, the text of their band. */
function colsOf(s: AppState, def: HkTableDef, day: ISODate): BuildCol[] {
  const g = hkTableGrid(s, def, day);
  const bandAt = (i: number): string | undefined => g.bands.find((b) => i >= b.from && i < b.from + b.span)?.text;
  return g.heads.map((h, i) => {
    const band = i ? bandAt(i - 1) : undefined;
    return { f: 'col', h: h.trim() || ' ', w: 'auto' as const, ...(band ? { band } : {}) };
  });
}

/**
 * The new form and the options of its template.
 * @returns null when `def` cannot be read (`readHkTable`)
 * @see test/pc6d-hk-paper.test.ts
 */
export function newHkReport(s: AppState, def0: HkTableDef, o: HkNewOpts): { form: Report; build: BuildOpts } | null {
  const def = readHkTable(def0);
  if (!def) return null;
  const word = def.word || 'ΗΚΑΙ';
  const name = (o.name.trim() || word).slice(0, HK_NAME_MAX);
  const cols = colsOf(s, def, o.day);
  const build: BuildOpts = {
    title: upper(name),
    cols,
    head: true,
    date: true,
    sig: 'list',
    land: o.land ?? cols.length > 7,
    sz: 11,
    fill: 'gray',
    nrows: 1,
  };
  const form: Report = {
    id: o.id,
    name,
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
    daily: true,
    hdId: FOLLOW_DEFAULT,
    hk: def,
  };
  return { form, build };
}
