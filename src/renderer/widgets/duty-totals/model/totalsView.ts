// The words, columns, order and sum lines of the duty totals on the screen.
//
// Purpose: `columnsOf` (the middle columns of a split), `shortHead`, `sortRows`, `sumOf`, `meanText`, `notesOf`.
// Does NOT: count duties (core/cadre/dutyTally.ts), hold state (useDutyTotals.ts) or draw (ui/).
// Owner layer: renderer/widgets/duty-totals. Why: pure, so it is testable without a render.
// Covering test: test/duty-totals-view.test.ts.
import { addDays, dm, dmy, MONTHS, weekday, type ISODate } from '../../../../shared/dates';
import { collator } from '../../../../shared/text';
import { bucketsOf, type Split, type TallyCol, type TallyRow } from '../../../../core/cadre/dutyTally';

/** Whose duties: the soldiers or the cadre. */
export type TotalsWho = 'soldiers' | 'cadre';
export const WHO_WORD: Record<TotalsWho, string> = { soldiers: 'στρατιώτες', cadre: 'στελέχη' };

export const SPLITS: { value: Split; label: string }[] = [
  { value: 's', label: 'Ανά υπηρεσία' },
  { value: 'd', label: 'Ανά μέρα' },
  { value: 'w', label: 'Ανά εβδομάδα' },
  { value: 'm', label: 'Ανά μήνα' },
];
export const splitOf = (v: unknown): Split => SPLITS.find((x) => x.value === v)?.value ?? 's';

export const DOW_SHORT = ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'];
/** «Νοέμβριος 2026» for `'2026-11'`. */
export const monthName = (ym: string): string => MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);

/** A heading that fits: a long service name keeps the first letters of each word (the tip has the full name). */
export const shortHead = (name: string): string =>
  name.length <= 12
    ? name
    : name
        .split(' ')
        .map((w) => (w.length > 7 ? w.slice(0, 5) + '.' : w))
        .join(' ');

/** A middle column. `day`: the day number of «Ανά μέρα»; `off`: a weekend or a holiday. */
export interface TotalsCol {
  id: string;
  label: string;
  sub?: string;
  tip: string;
  off: boolean;
}

/** The middle columns: the services, or every day, week or month of the period. */
export function columnsOf(
  by: Split,
  services: TallyCol[],
  from: ISODate,
  to: ISODate,
  isOff: (d: ISODate) => boolean,
): TotalsCol[] {
  if (by === 's') return services.map((c) => ({ id: c.id, label: shortHead(c.short), tip: c.name, off: false }));
  const years = from.slice(0, 4) !== to.slice(0, 4);
  return bucketsOf(from, to, by).map((b) => {
    if (by === 'm') {
      const label = MONTHS[+b.slice(5) - 1].slice(0, 3) + ' ' + b.slice(2, 4);
      return { id: b, label, tip: monthName(b), off: false };
    }
    if (by === 'w') {
      const label = dm(b) + (years ? '/' + b.slice(2, 4) : '');
      return { id: b, label, tip: dmy(b) + ' – ' + dmy(addDays(b, 6)), off: false };
    }
    return { id: b, label: String(+b.slice(8)), sub: DOW_SHORT[weekday(b)], tip: dmy(b), off: isOff(b) };
  });
}

/** The fixed columns after the name. */
export const LEAD = [
  { id: '_t', label: 'Σύνολο' },
  { id: '_w', label: 'Καθημ.' },
  { id: '_h', label: 'ΣΚ / αργίες' },
] as const;

/** The order chosen by a heading; `null` = the order of the list. */
export type TotalsSort = { k: string; dir: 1 | -1 } | null;

/** A press on a heading: most first (names: from Α), then the other way, then the order of the list. */
export function nextSort(cur: TotalsSort, k: string): TotalsSort {
  const first = k === '_name' ? 1 : -1;
  if (cur?.k !== k) return { k, dir: first };
  return cur.dir === first ? { k, dir: first === 1 ? -1 : 1 } : null;
}

/** The number of a row under a lead or middle column. */
export const numberOf = (r: TallyRow, k: string): number =>
  k === '_t' ? r.total : k === '_w' ? r.week : k === '_h' ? r.hol : r.cells[k]?.n || 0;

const textOf = (r: TallyRow, k: string): string => (k === '_name' ? r.name : k === '_l' ? r.last || '' : r.next || '9');

export function sortRows(rows: TallyRow[], sort: TotalsSort): TallyRow[] {
  if (!sort) return rows;
  const { k, dir } = sort;
  const text = k === '_name' || k === '_l' || k === '_n';
  return [...rows].sort(
    (a, b) => (text ? collator.compare(textOf(a, k), textOf(b, k)) : numberOf(a, k) - numberOf(b, k)) * dir,
  );
}

export const sumOf = (rows: TallyRow[], k: string): number => rows.reduce((n, r) => n + numberOf(r, k), 0);

/** The mean of the rows shown, with one decimal; empty when there are none. */
export const meanText = (sum: number, rows: number): string =>
  rows ? (sum / rows).toLocaleString('el-GR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : '';

/** The text of a middle cell. */
export function cellText(r: TallyRow, id: string, by: Split): string {
  const x = r.cells[id];
  if (!x || (!x.n && !x.codes.length)) return by === 'd' ? '' : '·';
  if (by === 'd') return x.codes.join('/');
  return String(x.n);
}

/** The lines under the table. */
export function notesOf(rows: TallyRow[], by: Split, to: ISODate, today: ISODate): string[] {
  let ahead = '';
  let hand = false;
  for (const r of rows) {
    const last = r.days[r.days.length - 1]?.d;
    if (last && last > today && last > ahead) ahead = last;
    hand ||= r.hand.length > 0;
  }
  const out: string[] = [];
  if (ahead) out.push('Μετρούν και οι υπηρεσίες που είναι ήδη στο πρόγραμμα ως ' + dm(ahead > to ? to : ahead) + '.');
  if (by === 'w' || by === 'm') out.push('Σε παρένθεση: ΣΚ και αργίες.');
  if (hand && (by === 'd' || by === 'w')) out.push('Οι υπηρεσίες που γράφτηκαν με το χέρι μετρούν μόνο στα σύνολα.');
  if (rows.some((r) => r.before)) out.push('Δεν μετρούν οι υπηρεσίες από πριν από την εφαρμογή.');
  return out;
}
