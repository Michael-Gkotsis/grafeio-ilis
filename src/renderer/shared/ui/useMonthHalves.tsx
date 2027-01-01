// The buttons «1–15», «16–31», «Όλος» of a month calendar in a narrow window.
// Purpose: `useMonthHalves` says which days the grid shows and gives the buttons for the month bar. The buttons show only
//   in a window under 1280 px wide where the whole month does not fit; they start on the half with today, else «1–15».
// Does NOT: save the choice (screen state) or cut any data: the menus, the picked days, Excel and print read the whole month.
// Owner layer: renderer/shared/ui. Why: the three month calendars use the same rule.
// Covering test: test/imp8-month-halves.test.ts.
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { useMedia } from './useMedia';
import { Segmented } from './Tabs';

export type Half = 'a' | 'b' | 'all';

/** The first and last day index (0 = the 1st) that a grid shows. */
export interface DayRange {
  from: number;
  to: number;
}

/** The widths in px of a calendar: the name column, one day and the columns after the days. */
export interface MonthCols {
  name: number;
  day: number;
  side: number;
}

/** True when `days` columns do not fit in `room` px; an unknown room (0) fits. */
export const needsHalves = (days: number, c: MonthCols, room: number): boolean =>
  room > 0 && c.name + days * c.day + c.side + 1 > room;

export const halfItems = (days: number): { value: Half; label: string }[] => [
  { value: 'a', label: '1–15' },
  { value: 'b', label: `16–${days}` },
  { value: 'all', label: 'Όλος' },
];

export const halfRange = (half: Half, days: number): DayRange | undefined =>
  half === 'all' ? undefined : half === 'a' ? { from: 0, to: 14 } : { from: 15, to: days - 1 };

// What the grid has: the screen without its padding (48) and the border of the grid.
const roomNow = (): number => {
  const main = typeof document === 'undefined' ? null : document.querySelector('.main');
  return main?.clientWidth ? main.clientWidth - 62 : 0;
};

// Measures only in a narrow window: on a wide one the whole month always shows, and reading a width costs a layout.
function useRoom(narrow: boolean): number {
  const [room, setRoom] = useState(() => (narrow ? roomNow() : 0));
  useLayoutEffect(() => {
    if (narrow) setRoom(roomNow());
  }, [narrow]);
  useEffect(() => {
    if (!narrow) return;
    const update = () => setRoom(roomNow());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [narrow]);
  return room;
}

/** What the screen of a calendar needs. */
export interface MonthHalves {
  /** The days the grid shows; undefined = the whole month. */
  range?: DayRange;
  /** The buttons for the month bar, or null when the month fits. */
  bar: ReactNode;
  /** Brings day index `i` into view (a jump to its cell); a negative index is a column that always shows. */
  show: (i: number) => void;
}

/**
 * @param ym 'YYYY-MM' of the month shown; a choice holds for its month only
 * @param days how many days it has
 * @param todayN the day of today in it, 0 when today is in another month
 */
export function useMonthHalves(ym: string, days: number, todayN: number, cols: MonthCols): MonthHalves {
  const narrow = useMedia('(max-width: 1279px)');
  const room = useRoom(narrow);
  const [chosen, setChosen] = useState<{ ym: string; half: Half }>();
  if (!narrow || !needsHalves(days, cols, room)) return { bar: null, show: () => {} };
  const half: Half = chosen?.ym === ym ? chosen.half : todayN > 15 ? 'b' : 'a';
  const choose = (h: Half) => setChosen({ ym, half: h });
  return {
    range: halfRange(half, days),
    bar: <Segmented small={true} label="Μέρες του μήνα" value={half} onChange={choose} items={halfItems(days)} />,
    show: (i) => {
      if (i >= 0 && half !== 'all') choose(i < 15 ? 'a' : 'b');
    },
  };
}
