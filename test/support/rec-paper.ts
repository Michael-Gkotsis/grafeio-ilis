// A form of «Έντυπα» with a list of records or `x:` columns, made and filled as the app does it.
import { defaultPick, pickForKind } from '../../src/core/reports/picks';
import type { RecDef } from '../../src/core/reports/recShape';
import { stateFieldOf } from '../../src/core/reports/xCols';
import type { BuildCol, BuildOpts, Report } from '../../src/core/model/reportTypes';
import { buildTemplate, fillReport } from '../../src/main/reports';
import { Workbook } from '../../src/main/xlsx';
import { forBuild, rowsOf, withBuilt } from '../../src/shared/reports';
import type { AppState } from '../../src/shared/domain';
import { TODAY } from './tableview-things-world';

export { TODAY };

export const col = (f: string, h = f, more: Partial<BuildCol> = {}): BuildCol => ({ f, h, w: 'auto', ...more });

export const emptyForm = (kind: Report['kind'], more: Partial<Report> = {}): Report => ({
  id: 'r1',
  name: 'Δοκιμή',
  tpl: '',
  sheet: '',
  head: 1,
  cols: [],
  cells: [],
  ...pickForKind('people', defaultPick(), 'name', kind),
  kind,
  split: 'none',
  day: 'today',
  out: 'file',
  ...more,
});

/** The stored form (template and places), as «Φτιάξ' το εδώ» makes it. */
export async function built(s: AppState, cols: BuildCol[], r0: Report, opts: Partial<BuildOpts> = {}) {
  const o: BuildOpts = {
    title: 'ΔΟΚΙΜΗ',
    cols,
    head: true,
    date: false,
    sig: 'none',
    land: true,
    sz: 10,
    fill: 'none',
    ...(r0.kind === 'blank' ? { nrows: 1 } : {}),
    ...opts,
  };
  const b = await buildTemplate(forBuild(o, r0), r0.kind, undefined, stateFieldOf(s));
  return { tpl: b.data, r: { ...withBuilt(r0, b, o), sigs: [] } as Report };
}

export async function filled(s: AppState, tpl: Uint8Array, r: Report, day = TODAY) {
  const ids = rowsOf(s, r, day).map((x) => x.id);
  const out = await fillReport(tpl, s, r, ids, day, { clock: { today: TODAY, now: 9 * 60 + 41 } });
  const wb = await Workbook.open(out.data);
  const names = wb.sheetNames();
  const grids = await Promise.all(names.map((n) => wb.values(n, 2100, 160)));
  return { out, wb, names, grids, grid: grids[0] };
}

export async function paperOf(s: AppState, cols: BuildCol[], r0: Report, day = TODAY, opts: Partial<BuildOpts> = {}) {
  const { tpl, r } = await built(s, cols, r0, opts);
  return { r, tpl, ...(await filled(s, tpl, r, day)) };
}

export const recForm = (rec: RecDef | unknown, more: Partial<Report> = {}): Report =>
  emptyForm('blank', { rec: rec as RecDef, ...more });

/** The rows under the headings: as many columns as `heads`, until the first fully empty one after `n` rows. */
export function body(grid: unknown[][], heads: string[], n: number): unknown[][] {
  const at = grid.findIndex((row) => row.includes(heads[0]) && row.includes(heads[heads.length - 1]));
  if (at < 0) throw new Error('no heading row: ' + heads.join(' | '));
  const first = grid[at].indexOf(heads[0]);
  return Array.from({ length: n }, (_, j) => heads.map((_h, i) => grid[at + 1 + j]?.[first + i] ?? null));
}
