// Until when a cadre member should take each «απαλλαγή», and which ones are taken.
//
// Purpose: `apalDue` (the last day and the take day of every duty row of `apalLedger`), `dueDay` (the last day of one
//   duty), `openDue` (how many are not taken and the earliest day from today) and `dueCell` (the words of the card).
// Does NOT: change the ledger or its balance (balance.ts), block anything or write the Excel.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: @decision Michael 23/12 (proposal 7). ν. 1157/1981, άρθρο 1Α (ν. 5195/2025, άρθρο 67, ΦΕΚ Α΄ 73/2025) and
//   ΦΕΚ Β΄ 3267/2023, άρθρο 8: the next working day; after duties on 2 or more days in a row, within one month; before a
//   day off, within the working days of the next week. Each take uses the oldest earned one that is still free.
// Covering test: test/apal-due.test.ts.
import { addDays, dm, dow, weekday, type ISODate } from '../lib/dates';
import { addMonths } from '../leaves/months';
import { isHol } from '../duty/holidays';
import type { Settings } from '../model/settings';
import type { CadreLeaveCfg } from '../model/cadreRecord';
import type { ApalRow } from './balance';

/** One duty row: the last day to take it, the part still free, and the day of the take that used it up. */
export interface ApalDue {
  due: ISODate;
  free: number;
  taken: ISODate | null;
}

/**
 * The last day to take the απαλλαγή of a duty. A working day is not a weekend and not a holiday of the unit.
 * @param day - the day of the duty
 * @param runEnd - the last day of the run of duties of `day`, when the run has 2 or more days
 */
export function dueDay(st: Settings, day: ISODate, runEnd?: ISODate): ISODate {
  if (runEnd) return addMonths(runEnd, 1);
  const next = addDays(day, 1);
  if (!isHol(st, next)) return next;
  const monday = addDays(day, (8 - weekday(day)) % 7 || 7);
  for (let i = 6; i >= 0; i--) if (!isHol(st, addDays(monday, i))) return addDays(monday, i);
  let d = addDays(monday, 7);
  for (let i = 0; i < 60 && isHol(st, d); i++) d = addDays(d, 1);
  return d;
}

/** Duty day → last day of its run, only for the runs of 2 or more days. */
function runEnds(days: ISODate[]): Map<ISODate, ISODate> {
  const sorted = [...new Set(days)].sort();
  const out = new Map<ISODate, ISODate>();
  let run: ISODate[] = [];
  for (const [i, d] of sorted.entries()) {
    run.push(d);
    if (sorted[i + 1] === addDays(d, 1)) continue;
    if (run.length > 1) for (const x of run) out.set(x, d);
    run = [];
  }
  return out;
}

const EPS = 1e-9;
interface Lot {
  info?: ApalDue;
  row: ApalRow;
  free: number;
}
interface Debt {
  n: number;
  d: ISODate;
}

/** A take uses the oldest free lots; what finds none is owed by the next ones earned. */
function use(lots: Lot[], debts: Debt[], n: number, d: ISODate): void {
  let left = n;
  while (left > EPS && lots.length) {
    const lot = lots[0];
    const k = Math.min(lot.free, left);
    lot.free -= k;
    left -= k;
    if (lot.info) lot.info.free = lot.free;
    if (lot.free > EPS) break;
    if (lot.info) lot.info.taken = d;
    lots.shift();
  }
  if (left > EPS) debts.push({ n: left, d });
}

/** An earned lot first pays what was taken before it was earned; returns the take day when nothing is left of it. */
function pay(lot: Lot, debts: Debt[]): ISODate | null {
  let day: ISODate | null = null;
  while (debts.length && lot.free > EPS) {
    const k = Math.min(debts[0].n, lot.free);
    lot.free -= k;
    debts[0].n -= k;
    day = debts[0].d;
    if (debts[0].n <= EPS) debts.shift();
  }
  return lot.free > EPS ? null : day;
}

/**
 * The due day of every duty row of a ledger (`apalLedger`, oldest first). The opening balance has none, but is used first.
 * With «λήγουν στο τέλος της χρονιάς» the free ones of an earlier year have no due day any more.
 * @param rows - the rows of `apalLedger`
 * @param st - the settings (the holidays)
 * @param expire - `apalExpire` of the settings
 * @param today - ISODate; needed only for `expire` 'year'
 */
export function apalDue(
  rows: readonly ApalRow[],
  st: Settings,
  expire: CadreLeaveCfg['apalExpire'] = 'never',
  today?: ISODate,
): Map<ApalRow, ApalDue> {
  const runs = runEnds(rows.filter((r) => r.kind === 'duty').map((r) => r.d));
  const out = new Map<ApalRow, ApalDue>();
  let lots: Lot[] = [];
  let debts: Debt[] = [];
  for (const row of rows) {
    if (row.kind === 'reset') {
      for (const l of lots) if (l.info) out.delete(l.row);
      lots = [];
      debts = [];
      continue;
    }
    if (row.gain > 0) {
      const lot: Lot = { row, free: row.gain };
      const paid = pay(lot, debts);
      if (row.kind === 'duty') {
        lot.info = { due: dueDay(st, row.d, runs.get(row.d)), free: lot.free, taken: paid };
        out.set(row, lot.info);
      }
      if (lot.free > EPS) lots.push(lot);
    }
    if (row.take > 0) use(lots, debts, row.take, row.d);
  }
  if (expire === 'year' && today)
    for (const l of lots) if (l.info && l.row.d.slice(0, 4) < today.slice(0, 4)) out.delete(l.row);
  return out;
}

/** The απαλλαγές not taken whose last day is today or later: how many and the earliest day; null = none. */
export function openDue(due: ReadonlyMap<ApalRow, ApalDue>, today: ISODate): { n: number; first: ISODate } | null {
  const open = [...due.values()].filter((x) => x.free > EPS && x.due >= today);
  if (!open.length) return null;
  return {
    n: open.reduce((a, x) => a + x.free, 0),
    first: open.map((x) => x.due).sort()[0],
  };
}

/** The words of the column «Πάρ’ την ως»; `warn` = not taken and the day is today, tomorrow or past. */
export function dueCell(x: ApalDue | undefined, today: ISODate): { text: string; warn: boolean } {
  if (!x) return { text: '', warn: false };
  if (x.taken) return { text: 'πήρε ' + dm(x.taken), warn: false };
  if (x.due < today) return { text: 'ως ' + dm(x.due) + ', πέρασε', warn: true };
  return { text: dow(x.due) + ' ' + dm(x.due), warn: x.due <= addDays(today, 1) };
}
