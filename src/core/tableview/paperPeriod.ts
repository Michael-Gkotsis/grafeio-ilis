// The period of a table of «Αναλύσεις» that sits on a paper of Έντυπα, and what the table is, in words.
//
// Purpose: `paperSpec` (the period a form keeps), `periodKey` / `periodOfKey` (the value of the select «Για ποιες μέρες
//   στο χαρτί»), `paperChoices` (its options) and `paperWhat` («Στρατιώτες, 9 στήλες»).
// Does NOT: run the table (paper.ts does) or know the catalogue of columns (this file is read by the screens).
// Owner layer: core/tableview (pure). Why: the dialog «Βάλ' το σε έντυπο…» and the form page offer the same choices.
// Covering test: test/tableview-paper.test.ts, test/tableview-form-screen.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { cmpWords } from './compare';
import { resolvePeriod } from './period';
import type { LineGroup, PeriodSpec, TableDef, ThingKey } from './types';

/**
 * The period a form keeps for the period of the page: a month chosen by name that is not this month stays that month
 * (fixed days); «this month» follows the paper.
 */
export function paperSpec(p: PeriodSpec, today: ISODate): PeriodSpec {
  if (p.k !== 'month' || !p.ym) return p;
  if (p.ym === today.slice(0, 7)) return { k: 'month' };
  const month = resolvePeriod({ settings: {} as never }, p, { today, now: 0 });
  return month.ok ? { k: 'range', from: month.from, to: month.to } : { k: 'month' };
}

/** The value of one option of the select. */
export function periodKey(p: PeriodSpec): string {
  if (p.k === 'ahead') return 'ahead:' + p.days;
  return p.k === 'range' ? 'fixed' : p.k;
}

/** The period of an option; 'fixed' is the range of `base`. */
export function periodOfKey(key: string, base: PeriodSpec): PeriodSpec | null {
  if (key === 'today' || key === 'month' || key === 'months3' || key === 'esso' || key === 'year') return { k: key };
  if (key === 'fixed') return base.k === 'range' ? base : null;
  const days = Number(key.startsWith('ahead:') ? key.slice(6) : NaN);
  return Number.isInteger(days) && days > 0 ? { k: 'ahead', days } : null;
}

/** The days the page offers after today. */
const AHEAD = [7, 14, 30];

/**
 * The options of «Για ποιες μέρες στο χαρτί».
 * @param base - the period the table has when the choice opens (a fixed range or other «ahead» days stay offered)
 * @param esso - the unit has the first day of the running series
 */
export function paperChoices(base: PeriodSpec, esso: boolean): { value: string; label: string }[] {
  const ahead = [...new Set([...AHEAD, ...(base.k === 'ahead' ? [base.days] : [])])].sort((a, b) => a - b);
  return [
    { value: 'today', label: 'Η μέρα του εντύπου' },
    { value: 'month', label: 'Ο μήνας του εντύπου' },
    { value: 'months3', label: '3 μήνες ως τον μήνα του εντύπου' },
    ...(base.k === 'year' ? [{ value: 'year', label: 'Η χρονιά του εντύπου' }] : []),
    ...(esso || base.k === 'esso' ? [{ value: 'esso', label: 'Η σειρά ΕΣΣΟ ως τη μέρα του εντύπου' }] : []),
    ...ahead.map((n) => ({ value: 'ahead:' + n, label: 'Οι επόμενες ' + n + ' μέρες από το έντυπο' })),
    ...(base.k === 'range' ? [{ value: 'fixed', label: 'Πάντα από ' + dmy(base.from) + ' ως ' + dmy(base.to) }] : []),
  ];
}

const THING_NAMES: Record<ThingKey, string> = {
  cadre: 'Στελέχη',
  status: 'Καταστάσεις',
  seat: 'Υπηρεσίες',
  weapon: 'Όπλα',
  wmove: 'Κινήσεις όπλων',
  out: 'Έξοδοι',
  vehicle: 'Οχήματα',
  room: 'Θάλαμοι',
  bed: 'Κρεβάτια',
  locker: 'Φοριαμοί',
};
const GROUP_NAMES: Record<LineGroup, string> = {
  room: 'Θάλαμοι',
  platoon: 'Ουλαμοί',
  rank: 'Βαθμοί',
  esso: 'ΕΣΣΟ',
  si: 'Σ.Ι.',
  eid: 'Ειδικότητες',
  spec: 'Ο/Σ',
  post: 'Πόστα',
  role: 'Ρόλοι',
};

function rowsName(def: TableDef): string {
  const row = def.row;
  if (row.by === 'day') return 'Μέρες';
  if (row.by === 'person') return 'Στρατιώτες';
  if (row.by === 'office') return 'Όλο το γραφείο';
  if (row.by === 'group') return GROUP_NAMES[row.key];
  return THING_NAMES[row.of];
}

/** «Στρατιώτες, 9 στήλες»; a turned table has one column for each group, so it says that. */
export function paperWhat(def: TableDef): string {
  if (def.cmp) return 'Σύγκριση: ' + cmpWords(def);
  const n = def.cols.length + 1;
  return def.turned ? rowsName(def) + ', γυρισμένος' : rowsName(def) + ', ' + n + ' στήλες';
}
