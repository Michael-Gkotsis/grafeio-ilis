// A month as weeks × weekdays, coloured by how much happened each day.
// Purpose: `MonthMap` («Χάρτης μήνα»): Monday first, five sequential olive steps, the day number in each cell.
// Does NOT: use red or green (the colour says «more», never «good» or «bad»); a day with no data stays an empty box.
// Owner layer: renderer/shared/ui/charts. Why: sequential colour (one hue, light → dark) is the honest way to show a
//   quantity over a calendar; the legend says «λιγότερες … περισσότερες».
// Covering test: test/charts-render.test.tsx.
import { ChartFrame } from './ChartFrame';
import { ChartTip } from './ChartTip';
import { fmtDM, fmtNum, round1 } from './model/scale';
import type { TableData } from './model/tables';
import { useMarks, type Marks, type PickInfo } from './useChartTip';

/** The weekday headings, Monday first. */
export const WEEKDAYS = ['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ'] as const;

/** Props of `MonthMap`. */
export interface MonthMapProps {
  year: number;
  /** 1-12. */
  month: number;
  /** One value per day of the month, day 1 first; null = no data. */
  values: (number | null)[];
  title?: string;
  sub?: string;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  /** Words after the number in the tooltip («υπηρεσίες»). */
  unit?: string;
  /** Called with the day (`index` = day - 1) when the user presses a cell. */
  onPick?: (info: PickInfo) => void;
  cell?: number;
}

const GAP = 4;
const HEAD = 18;

/** Weekday of the first day, 0 = Monday. */
export const firstWeekday = (year: number, month: number): number => (new Date(year, month - 1, 1).getDay() + 6) % 7;

/** Step 0-4 of a value between `lo` and `hi`; one value for the whole month gives the middle step. */
export function stepOf(v: number, lo: number, hi: number): number {
  if (hi === lo) return 2;
  return Math.min(4, Math.floor(((v - lo) / (hi - lo)) * 5));
}

interface DayGeo {
  first: number;
  cell: number;
  /** Height of a cell. */
  ch: number;
  lo: number;
  hi: number;
  month: number;
  year: number;
  unit: string;
}

/** One day: a rounded box in its step colour with the day number; no data = an empty outlined box. */
function DayCell({ k, v, geo, mark }: { k: number; v: number | null; geo: DayGeo; mark: Marks['mark'] }) {
  const { first, cell, ch, month, year, unit } = geo;
  const day = k + 1;
  const x = ((k + first) % 7) * (cell + GAP);
  const y = HEAD + Math.floor((k + first) / 7) * (ch + GAP);
  const step = v == null ? 'none' : `s${stepOf(v, geo.lo, geo.hi) + 1}`;
  const date = `${fmtDM(day, month)}/${year}`;
  const value = v == null ? 'χωρίς στοιχεία' : `${fmtNum(v)}${unit ? ` ${unit}` : ''}`;
  return (
    <g
      className="chart__mark"
      {...mark({ title: date, rows: [{ text: value }] }, `${date}: ${value}`, { category: date, index: k, value: v })}
    >
      <rect className={`mmap__cell mmap__cell--${step}`} x={x} y={y} width={cell} height={ch} rx={4} />
      <text className={`mmap__day mmap__day--${step}`} x={x + cell / 2} y={round1(y + ch / 2 + 4)} textAnchor="middle">
        {day}
      </text>
    </g>
  );
}

/** The calendar. */
export function MonthMap({
  year,
  month,
  values,
  title,
  sub,
  initialTable,
  unit = '',
  onPick,
  cell = 52,
}: MonthMapProps) {
  const { ref, tip, mark } = useMarks(onPick);
  const present = values.filter((v): v is number => v != null);
  const lo = Math.min(...present);
  const hi = Math.max(...present);
  const first = firstWeekday(year, month);
  const rows = Math.ceil((values.length + first) / 7);
  const ch = round1(cell * 0.72);
  const w = 7 * (cell + GAP) - GAP;
  const h = HEAD + rows * (ch + GAP);
  const table: TableData = {
    head: ['Μέρα', unit ? `Τιμή (${unit})` : 'Τιμή'],
    rows: values.map((v, i) => [`${fmtDM(i + 1, month)}/${year}`, v == null ? '–' : fmtNum(v)]),
  };
  return (
    <ChartFrame title={title} sub={sub} initialTable={initialTable} table={table}>
      <div className="chart__plot" ref={ref}>
        <svg className="chart__svg" viewBox={`0 0 ${w} ${h}`} width={w} role="img" aria-label={title ?? 'Χάρτης μήνα'}>
          {WEEKDAYS.map((d, i) => (
            <text key={d} className="chart__tick" x={i * (cell + GAP) + cell / 2} y={12} textAnchor="middle">
              {d}
            </text>
          ))}
          {values.map((v, k) => (
            <DayCell
              key={fmtDM(k + 1, month)}
              k={k}
              v={v}
              geo={{ first, cell, ch, lo, hi, month, year, unit }}
              mark={mark}
            />
          ))}
        </svg>
        <ChartTip tip={tip} />
      </div>
      <div className="mmap__scale">
        <span>λιγότερες</span>
        {[1, 2, 3, 4, 5].map((s) => (
          <i key={s} className={`mmap__step mmap__cell--s${s}`} />
        ))}
        <span>περισσότερες</span>
      </div>
    </ChartFrame>
  );
}
