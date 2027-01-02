// Writing the duty check into EVERY month sheet of the file (PR 2.20b, sim P-022).
//
// Purpose: `writeGroupMonths` and `writeSourceMonths` (the same as `writeGroup` / `writeSource` of sources.ts), but a duty
//   check whose file has LATER month sheets (after the saved sheet's month) with the layout of the saved sheet writes each
//   day into the sheet of ITS month. Older month sheets are never written (the unit's history; the app did not read them).
//   `mergeDutyOutcomes` folds the results of the sheets into the one result of the kind.
// Does NOT: plan cells (core/excel-in/dutyCheckBack.ts: it writes only the days of the month of its sheet, so a day of
//   another month never lands in the wrong sheet), create a sheet (a month with no sheet stays the «Νέος μήνας» of
//   sources.ts) or change any other kind.
// Owner layer: main (Node: opens the file). Why: sources.ts is over the size limit and may not grow.
// Covering test: test/pr220b-month-sheets.test.ts.
import fs from 'fs';
import type { ListKind, SourceBinding } from '../core/model/bindings';
import type { AppState } from '../core/model/state';
import type { ISODate } from '../core/lib/dates';
import type { RawSheet } from '../core/excel-in/roster';
import { otherMonthSheets } from '../core/excel-in/dutyMonths';
import { yearSheetText } from '../core/excel-in/dutyMonthsText';
import { bindingMonth, monthOf } from '../core/excel-in/sheetMonth';
import { MAX_COLS, writeGroup, writeSource, type SourceMeta, type WriteOutcome } from './sources';
import { Workbook } from './xlsx';

type Job = { kind: ListKind; b: SourceBinding; meta?: SourceMeta };
type Opts = { tidy?: boolean; at?: number };
type Ok = Extract<WriteOutcome, { ok: true }>;

/** The month of a «day|person» key. */
const keyMonth = (k: string) => k.slice(0, 7);

/**
 * One result from the results of the sheets of a duty check.
 * @param main - the result of the saved sheet (its file, binding and stamp stay)
 * @param extras - the results of the other month sheets, with their names
 * @param oldKeys - the «day|person» keys the app had before this write
 * @param months - the months of every sheet that was written: keys of other months stay as they were
 * @returns the first failure, else the sums, with the keys of all the sheets
 */
export function mergeDutyOutcomes(
  main: WriteOutcome,
  extras: { name: string; out: WriteOutcome }[],
  oldKeys: string[],
  months: Set<string>,
): WriteOutcome {
  const bad = [main, ...extras.map((x) => x.out)].find((x) => !x.ok);
  if (bad) return bad;
  const m = main as Ok;
  const rest = extras.map((x) => ({ name: x.name, out: x.out as Ok }));
  const all = [m, ...rest.map((x) => x.out)];
  const keys = new Set([...oldKeys.filter((k) => !months.has(keyMonth(k))), ...all.flatMap((x) => x.meta.keys || [])]);
  const warn = [...(m.warn || []), ...rest.flatMap((x) => (x.out.warn || []).map((t) => 'Φύλλο ' + x.name + ': ' + t))];
  return {
    ...m,
    unchanged: all.every((x) => x.unchanged),
    added: all.reduce((n, x) => n + x.added, 0),
    changed: all.reduce((n, x) => n + x.changed, 0),
    cleared: all.reduce((n, x) => n + x.cleared, 0),
    foreign: all.reduce((n, x) => n + x.foreign, 0),
    notFound: [...new Set(all.flatMap((x) => x.notFound))],
    ...(warn.length ? { warn } : {}),
    meta: { ...m.meta, keys: [...keys] },
  };
}

/** The other sheets to write, every written month, and the sentences for filled sheets with no year left alone. */
interface MonthJobs {
  extra: Job[];
  months: Set<string>;
  warn: string[];
}

/** The other month sheets of the file of a duty-check job, as jobs (the saved sheet is NOT among them), with their months. */
async function monthJobs(j: Job, today: ISODate): Promise<MonthJobs | null> {
  if (j.kind !== 'duties' || !fs.existsSync(j.b.file)) return null;
  const wb = await Workbook.open(await fs.promises.readFile(j.b.file));
  if (!wb.hasSheet(j.b.sheet)) return null;
  const saved: RawSheet = { name: j.b.sheet, rows: await wb.values(j.b.sheet, 2000, MAX_COLS) };
  const savedMonth = bindingMonth(saved, j.b, today);
  if (!savedMonth) return null;
  // a name with a year and an older month is the unit's history: not read at all (Atom, 2 GB). A name with no year is
  // read, because only the cells tell its year (sheetYear.ts).
  const later = wb.sheetNames().filter((n) => {
    const month = monthOf(n, today);
    return n !== j.b.sheet && !!month && !(/20\d\d/.test(n) && month < savedMonth);
  });
  const sheets: RawSheet[] = [saved];
  for (const name of later) sheets.push({ name, rows: await wb.values(name, 2000, MAX_COLS) });
  const more = otherMonthSheets(sheets, j.b, today, savedMonth, j.meta?.keys);
  const warn = more.skipped.filter((x) => x.why === 'year').map(yearSheetText);
  if (!more.use.length && !warn.length) return null;
  return {
    extra: more.use.map((x) => ({ ...j, b: x.b })),
    months: new Set([savedMonth, ...more.use.map((x) => x.month)]),
    warn,
  };
}

/**
 * `writeGroup` with the month sheets of a duty check: a job of kind `duties` becomes one job per month sheet (the saved
 * sheet last, so the stamp of the file and the binding are the ones the app keeps), and one result per original job.
 * @param jobs - as for `writeGroup`
 */
export async function writeGroupMonths(
  jobs: Job[],
  s: AppState,
  today: ISODate,
  opts: Opts = {},
): Promise<WriteOutcome[]> {
  const plans = await Promise.all(jobs.map((j) => monthJobs(j, today)));
  if (!plans.some(Boolean)) return writeGroup(jobs, s, today, opts);
  const flat = jobs.flatMap((j, i) => [...(plans[i]?.extra || []), j]);
  const res = await writeGroup(flat, s, today, opts);
  let at = 0;
  return jobs.map((j, i) => {
    const n = plans[i]?.extra.length || 0;
    const mine = res.slice(at, at + n + 1);
    at += n + 1;
    if (!plans[i]) return mine[n];
    const extras = plans[i]!.extra.map((x, k) => ({ name: x.b.sheet, out: mine[k] }));
    const out = mergeDutyOutcomes(mine[n], extras, j.meta?.keys || [], plans[i]!.months);
    const warn = plans[i]!.warn;
    return out.ok && warn.length ? { ...out, warn: [...(out.warn || []), ...warn] } : out;
  });
}

/** `writeSource` with the month sheets of a duty check (see `writeGroupMonths`); every other kind goes straight to `writeSource`. */
export async function writeSourceMonths(
  kind: ListKind,
  b: SourceBinding,
  s: AppState,
  meta: SourceMeta | undefined,
  today: ISODate,
  opts: { tidy?: boolean; create?: boolean; at?: number } = {},
): Promise<WriteOutcome> {
  const job = { kind, b, meta };
  if (!(await monthJobs(job, today))) return writeSource(kind, b, s, meta, today, opts);
  return (await writeGroupMonths([job], s, today, opts))[0];
}
