// The section «Υπηρεσίες» of the card: the table per month and the list of every duty (soldier and cadre the same).
//
// Purpose: `dutySection` draws a `DutyData`; the soldier and cadre builders fill that data.
// Does NOT: count duties (dutySoldier.ts and dutyCadre.ts use the app's own counts).
// Owner layer: core/card (pure).
// Why: one place gives both cards the same tables; at most 7 month columns fit, else one table per year.
// Covering test: test/person-card-core.test.ts.
import type { ISODate } from '../lib/dates';
import { col } from './sections';
import { dayCell } from './text';
import type { CardBlock, CardCol, SectionDef } from './types';

/** One month of duties: `byKey` = per duty; `total` = as the app counts them. */
export interface DutyMonth {
  ym: string;
  total: number;
  byKey: Record<string, number>;
}

/** The duties of one person in the chosen days. `days` are oldest first. */
export interface DutyData {
  total: number;
  hol: number;
  months: DutyMonth[];
  /** The duties from before the app (no date), only with the whole time. */
  before: number;
  /** Key → the word of the row. */
  names: Map<string, string>;
  days: { d: ISODate; place: string }[];
}

const SHORT = ['ΙΑΝ', 'ΦΕΒ', 'ΜΑΡ', 'ΑΠΡ', 'ΜΑΙ', 'ΙΟΥΝ', 'ΙΟΥΛ', 'ΑΥΓ', 'ΣΕΠ', 'ΟΚΤ', 'ΝΟΕ', 'ΔΕΚ'];
/** Month columns that fit side by side in one table; with more, one table per year. */
const MAX_COLS = 7;

const sumOf = (months: DutyMonth[], key: string) => months.reduce((n, m) => n + (m.byKey[key] || 0), 0);

/** The keys with a duty in the months, in the order of `names`. */
const keysOf = (d: DutyData, months: DutyMonth[]) => [...d.names.keys()].filter((k) => sumOf(months, k) > 0);

/** A months table: rows per duty, the last row = the totals of the months. `slots` = the months of the columns. */
function monthTable(d: DutyData, slots: (DutyMonth | undefined)[], head: CardCol[], span: number[]): CardBlock {
  const here = slots.filter((m): m is DutyMonth => !!m);
  const cell = (n: number) => n || '';
  const rows = keysOf(d, here).map((k) => [
    d.names.get(k)!,
    ...slots.map((m) => cell(m?.byKey[k] || 0)),
    sumOf(here, k),
  ]);
  const totalRow = ['ΣΥΝΟΛΟ', ...slots.map((m) => cell(m?.total || 0)), here.reduce((n, m) => n + m.total, 0)];
  const cols = [
    { ...head[0], span: span[0] },
    ...head.slice(1, -1).map((c) => ({ ...c, span: span[1] })),
    { ...head[head.length - 1], span: span[2] },
  ];
  return { t: 'table', cols, rows, totalRow };
}

/** Up to 7 months: one column each. */
function fewMonths(d: DutyData): CardBlock[] {
  const n = d.months.length;
  const many = new Set(d.months.map((m) => m.ym.slice(0, 4))).size > 1;
  const w = Math.min(12, Math.max(4, Math.floor(24 / n)));
  const heads = d.months.map((m) => SHORT[+m.ym.slice(5) - 1] + (many ? ' ' + m.ym.slice(2, 4) : ''));
  const cols = [col('ΥΠΗΡΕΣΙΑ', 0, 'l'), ...heads.map((h) => col(h, 0)), col('ΣΥΝΟΛΟ', 0)];
  return [monthTable(d, d.months, cols, [40 - w * n, w, 8])];
}

/** More months: one table per year with all 12 columns; the first heading is the year. */
function yearTables(d: DutyData): CardBlock[] {
  const years = [...new Set(d.months.map((m) => m.ym.slice(0, 4)))];
  return years.map((y) => {
    const slots = SHORT.map((_x, i) => d.months.find((m) => m.ym === y + '-' + String(i + 1).padStart(2, '0')));
    const cols = [col(y, 0, 'l'), ...SHORT.map((m) => col(m, 0)), col('ΣΥΝΟΛΟ', 0)];
    return monthTable(d, slots, cols, [8, 3, 4]);
  });
}

/** Every duty, newest first, in three columns that read down. */
function dayTable(days: DutyData['days'], what: string): CardBlock {
  const list = [...days].reverse();
  const year = new Set(list.map((x) => x.d.slice(0, 4))).size > 1;
  const n = Math.ceil(list.length / 3);
  const rows = Array.from({ length: n }, (_x, i) =>
    [0, 1, 2].flatMap((k) => {
      const e = list[i + k * n];
      return e ? [dayCell(e.d, year), e.place] : ['', ''];
    }),
  );
  const cols = [0, 1, 2].flatMap(() => [col('ΜΕΡΑ', 6), col(what, 10, 'l')]);
  return { t: 'table', cols, rows };
}

/** The section «ΥΠΗΡΕΣΙΕΣ», or null with no duty. `what` = the heading of the list («ΘΕΣΗ» or «ΥΠΗΡΕΣΙΑ»). */
export function dutySection(d: DutyData, what: string): SectionDef | null {
  if (!d.total && !d.days.length) return null;
  const items = [
    ...(d.months.length ? [{ id: 'duty.months', label: 'Σύνολα ανά μήνα', on: true, count: d.months.length }] : []),
    ...(d.days.length
      ? [{ id: 'duty.days', label: 'Κάθε υπηρεσία με τη μέρα της', on: true, count: d.days.length }]
      : []),
  ];
  const right = 'ΣΥΝΟΛΟ ' + d.total + ', ΑΠΟ ΑΥΤΕΣ ' + d.hol + ' ΣΕ ΣΚ / ΑΡΓΙΑ';
  return {
    id: 'duty',
    label: 'Υπηρεσίες',
    items,
    private: [],
    blocks: (has) => {
      const months = has('duty.months') && d.months.length > 0;
      const days = has('duty.days') && d.days.length > 0;
      if (!months && !days && !(d.before && (has('duty.months') || has('duty.days')))) return [];
      const before: CardBlock[] = d.before
        ? [{ t: 'wide', label: 'ΠΡΙΝ ΤΗΝ ΕΦΑΡΜΟΓΗ', text: d.before + ' ΥΠΗΡΕΣΙΕΣ ΧΩΡΙΣ ΗΜΕΡΟΜΗΝΙΑ' }]
        : [];
      return [
        { t: 'sec', title: 'ΥΠΗΡΕΣΙΕΣ', right },
        ...(months ? (d.months.length <= MAX_COLS ? fewMonths(d) : yearTables(d)) : []),
        ...(has('duty.months') ? before : []),
        ...(days ? [dayTable(d.days, what)] : []),
      ];
    },
  };
}
