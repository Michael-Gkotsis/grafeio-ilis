// «ΗΚΑΙ › Στήσιμο › Στήλες»: the picture of the columns and the words of its panel (PC.6b).
// Purpose: `picCols` = every column of the app's ΗΚΑΙ form in paper order (Δύναμη, the prevented columns and their total, the
//   absent ones and their total, «Διαθέσιμοι», then the columns with no group), `picBands` = the group bands above them,
//   `picNums` = the number of each row and column (the total row too), and the words of the side panel.
// Does NOT: count (the numbers come from `hkaiCounts` made after the first paint, `useColsToday.ts`), save anything
//   (`colsDraft.ts`, `useColsEdit.ts`) or draw (`ui/setup/ColsPicture.tsx`).
// Owner layer: renderer/pages/hkai. Why: Michael 15/12 (mockup C13): a picture of the columns with today's numbers, built by
//   the screen from the same rules as the paper (the blank column of the form is not shown; own columns stand at the end of their group).
// Covering test: test/pc6b-cols-screen.test.ts.
import type { Hkai } from '../../../../core/duty/hkaiCount';
import { absKeysOf, hkColOwn, hkRowList, kolKeysOf } from '../../../../core/people/hkRows';
import { hkColLabelS, hkColShortS, hkInfoColsOf } from '../../../../core/people/hkInfoCols';
import type { Settings } from '../../../../core/model/settings';
import { hkRowLabel } from '../../../../shared/unit';
import { upper } from '../../../../shared/text';

/** The kind of a column of the picture. */
export type PicKind = 'sum' | 'state' | 'own' | 'total' | 'avail' | 'info';
/** One column of the picture. `grp` = the total it is in (`none` = in no group). */
export interface PicCol {
  key: string;
  kind: PicKind;
  grp: 'kol' | 'abs' | 'none';
  head: string;
}

/** The columns in paper order. */
export function picCols(st: Settings): PicCol[] {
  const lists = st.lists;
  const mk = (key: string, kind: PicKind, grp: PicCol['grp']): PicCol => ({
    key,
    kind,
    grp,
    head: hkColShortS(key, st),
  });
  const state = (grp: 'kol' | 'abs') => (k: string) => mk(k, hkColOwn(k, lists) ? 'own' : 'state', grp);
  return [
    mk('sum', 'sum', 'none'),
    ...kolKeysOf(lists)
      .filter((k) => k !== 'bl')
      .map(state('kol')),
    mk('sumK', 'total', 'kol'),
    ...absKeysOf(lists).map(state('abs')),
    mk('sumA', 'total', 'abs'),
    mk('avail', 'avail', 'none'),
    ...hkInfoColsOf(lists).map((x) => mk(x.key, 'info', 'none')),
  ];
}

/** A band above the columns: «ΚΩΛΥΟΜΕΝΟΙ» / «ΑΠΟΝΤΕΣ» over `span` columns; a column with no band has `grp: 'none'`. */
export interface PicBand {
  /** The key of its first column. */
  key: string;
  grp: 'kol' | 'abs' | 'none';
  span: number;
}
/** The bands: neighbours of the same group are one band (`none` columns are drawn without a band text). */
export function picBands(cols: PicCol[]): PicBand[] {
  return cols.reduce<PicBand[]>((out, c) => {
    const last = out[out.length - 1];
    if (last && last.grp === c.grp && c.grp !== 'none') last.span++;
    else out.push({ key: c.key, grp: c.grp, span: 1 });
    return out;
  }, []);
}
/** The text of a band. */
export const bandWord = (grp: PicBand['grp']): string =>
  grp === 'kol' ? 'ΚΩΛΥΟΜΕΝΟΙ' : grp === 'abs' ? 'ΑΠΟΝΤΕΣ' : '';

/** The numbers: one object per ΗΚΑΙ row (column key → people) and the row of totals. */
export interface PicNums {
  rows: { name: string; n: Record<string, number> }[];
  total: Record<string, number>;
}
/**
 * The number of every column on every row, from the count of the day `hk` and the numbers of the columns with a value
 * (`vals`: column key → row name → people). A total of a group adds the cells of its group; «Διαθέσιμοι» = Δύναμη − Απόντες;
 * a column with no group is in no total.
 */
export function picNums(st: Settings, hk: Hkai, vals: Record<string, Record<string, number>>, cols: PicCol[]): PicNums {
  const info = new Map(hkInfoColsOf(st.lists).map((x) => [x.key, x] as const));
  const of = (name: string): Record<string, number> => {
    const r = hk.rank[name];
    const c = r?.c ?? {};
    const sumOf = (grp: 'kol' | 'abs') =>
      cols.filter((x) => x.grp === grp && x.kind !== 'total').reduce((a, x) => a + (c[x.key] || 0), 0);
    const out: Record<string, number> = {};
    for (const col of cols) {
      const def = info.get(col.key);
      if (col.kind === 'sum') out[col.key] = r?.n ?? 0;
      else if (col.kind === 'total') out[col.key] = sumOf(col.grp as 'kol' | 'abs');
      else if (col.kind === 'avail') out[col.key] = (r?.n ?? 0) - sumOf('abs');
      else if (def?.val) out[col.key] = vals[col.key]?.[name] || 0;
      else if (def?.sum) out[col.key] = def.sum.reduce((a, k) => a + (c[k] || 0), 0);
      else out[col.key] = c[col.key] || 0;
    }
    return out;
  };
  const rows = hkRowList(st.lists).map((name) => ({ name: upper(hkRowLabel(name, st)), n: of(name) }));
  const total: Record<string, number> = {};
  for (const col of cols) total[col.key] = rows.reduce((a, r) => a + r.n[col.key], 0);
  return { rows, total };
}

/** The title of the panel: «Στήλη 6 · «ΜΑΓΕΙΡΙΑ» → «ΚΑΡΑΝΤΙΝΑ»»; the arrow shows only when the heading changed. */
export function panelTitle(cols: PicCol[], key: string, st: Settings, head: string): string {
  const was = upper(hkColLabelS(key, st));
  const now = upper(head.trim());
  return (
    'Στήλη ' +
    (cols.findIndex((c) => c.key === key) + 1) +
    ' · «' +
    was +
    '»' +
    (now && now !== was ? ' → «' + now + '»' : '')
  );
}

/** The sentence under «Ομάδα»: which total counts the column and what «Διαθέσιμοι» does. */
export function groupSentence(col: PicCol, st: Settings): string {
  const name = (k: string) => '«' + upper(hkColShortS(k, st)) + '»';
  const avail = 'Οι ' + name('avail') + ' μένουν Σύνολο − Απόντες.';
  if (col.kind === 'sum') return 'Η ' + name('sum') + ' είναι όλοι οι άνδρες της γραμμής.';
  if (col.kind === 'avail') return 'Οι ' + name('avail') + ' είναι Σύνολο − Απόντες.';
  if (col.kind === 'total')
    return (
      'Το ' + name(col.key) + ' είναι το σύνολο της ομάδας ' + (col.grp === 'abs' ? 'των απόντων.' : 'των κωλυομένων.')
    );
  if (col.grp === 'kol') return 'Το ' + name('sumK') + ' τη μετρά. ' + avail;
  if (col.grp === 'abs')
    return 'Το ' + name('sumA') + ' τη μετρά και οι ' + name('avail') + ' τη βγάζουν: Σύνολο − Απόντες.';
  return 'Δεν μπαίνει σε κανένα σύνολο. ' + avail;
}

/** The group of a column in words (read-only for a column of the form). */
export const groupWord = (grp: PicCol['grp']): string =>
  grp === 'kol' ? 'Κωλυόμενοι' : grp === 'abs' ? 'Απόντες' : 'Χωρίς ομάδα';

/** A number for the picture: «…» until the numbers are made after the first paint. */
export const cellText = (n: number | undefined): string => (n === undefined ? '…' : String(n));
