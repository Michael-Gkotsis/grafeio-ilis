// The period of the table as text in the route and as words on the screen.
//
// Purpose: `periodText` / `readPeriod` (route param `tvp`), `periodLabel` (the bar button), `periodChips`.
// Does NOT: resolve days (core/tableview `resolvePeriod` does) or keep state.
// Owner layer: renderer/pages/tableview (pure). Why: «Πίσω» and the menu must bring the same table back.
// Covering test: test/tableview-view.test.ts.
import { fmtDate, fmtDay } from '../../../../core/tableview';
import type { PeriodSpec } from '../../../../core/tableview';
import { MONTHS } from '../../../../core/lib/dates';
import { addDays, dayOrd, type ISODate } from '../../../../shared/dates';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** «today», «m», «m2026-11», «p3», «esso», «r2026-12-01..2026-12-07», «a14». */
export function periodText(p: PeriodSpec): string {
  if (p.k === 'month') return 'm' + (p.ym ?? '');
  if (p.k === 'months3') return 'p3';
  if (p.k === 'range') return 'r' + p.from + '..' + p.to;
  if (p.k === 'ahead') return 'a' + p.days;
  return p.k;
}

/** The period of a route text, or null when it says nothing the page knows. */
export function readPeriod(text: unknown): PeriodSpec | null {
  if (typeof text !== 'string') return null;
  if (text === 'today') return { k: 'today' };
  if (text === 'm') return { k: 'month' };
  if (/^m\d{4}-(0[1-9]|1[0-2])$/.test(text)) return { k: 'month', ym: text.slice(1) };
  if (text === 'p3') return { k: 'months3' };
  if (text === 'esso') return { k: 'esso' };
  if (text === 'year') return { k: 'year' };
  if (/^a\d{1,3}$/.test(text)) return { k: 'ahead', days: Number(text.slice(1)) };
  const [from, to] = text.slice(1).split('..');
  return text.startsWith('r') && DAY.test(from) && DAY.test(to ?? '') ? { k: 'range', from, to } : null;
}

const monthName = (ym: string): string => MONTHS[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4);

/** The words of the period on the bar button. */
export function periodLabel(p: PeriodSpec, today: ISODate): string {
  if (p.k === 'today') return 'Σήμερα';
  if (p.k === 'month') return monthName(p.ym ?? today.slice(0, 7));
  if (p.k === 'months3') return '3 μήνες';
  if (p.k === 'esso') return 'Όλη η σειρά ΕΣΣΟ';
  if (p.k === 'ahead') return 'Επόμενες ' + p.days + ' μέρες';
  if (p.k === 'year') return today.slice(0, 4);
  return fmtDay(p.from) + ' – ' + fmtDate(p.to);
}

/** Monday of the week of `d`. */
const monday = (d: ISODate): ISODate => addDays(d, -((dayOrd(d) - dayOrd('2024-01-01')) % 7));

/** The month before `today` as «2026-11». */
const lastMonth = (today: ISODate): string => addDays(today.slice(0, 7) + '-01', -1).slice(0, 7);

/** One chip of the period panel. */
export interface PeriodChip {
  label: string;
  spec: PeriodSpec;
}

/** The chips of the panel, in the order of the mockup. */
export function periodChips(today: ISODate, soldiers = true): PeriodChip[] {
  const from = monday(today);
  return [
    { label: 'Σήμερα', spec: { k: 'today' } },
    { label: 'Αυτή η εβδομάδα', spec: { k: 'range', from, to: addDays(from, 6) } },
    { label: 'Αυτός ο μήνας', spec: { k: 'month' } },
    { label: 'Προηγούμενος μήνας', spec: { k: 'month', ym: lastMonth(today) } },
    { label: '3 μήνες', spec: { k: 'months3' } },
    { label: 'Αυτός ο χρόνος', spec: { k: 'year' } },
    // why: a series is a thing of the soldiers
    ...(soldiers ? [{ label: 'Όλη η σειρά ΕΣΣΟ', spec: { k: 'esso' } } as const] : []),
    ...[7, 14, 30].map((days): PeriodChip => ({ label: 'Επόμενες ' + days + ' μέρες', spec: { k: 'ahead', days } })),
  ];
}
