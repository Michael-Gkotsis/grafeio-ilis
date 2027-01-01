// Which day columns `MonthGrid` shows and where it scrolls.
// Purpose: `useShownDays` cuts the month to the half asked for; `useFocusDay` scrolls to one day.
// Does NOT: draw anything or change the day index of a cell (it always counts from the 1st).
// Owner layer: renderer/shared/ui. Why: MonthGrid.tsx stays under 400 lines.
// Covering test: test/imp8-month-halves.test.ts, test/pr218-cadre-grid.test.ts.
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type { DayRange } from './useMonthHalves';

/** The days to draw and `off`, the day index of the first one. */
export function useShownDays<T>(days: T[], half: DayRange | undefined) {
  const from = half?.from ?? 0;
  const to = half?.to ?? days.length - 1;
  const shown = useMemo(() => days.slice(from, to + 1), [days, from, to]);
  return { shown, off: from };
}

/** Runs `run` only when `off` is another day than at the last run (not at the first draw). */
export function useOnShift(off: number, run: () => void): void {
  const last = useRef(off);
  useEffect(() => {
    if (last.current === off) return;
    last.current = off;
    run();
  });
}

/** Scrolls the grid so that day `focus` is the first one next to the sticky name column (no layout = nothing happens). */
export function useFocusDay(boxRef: RefObject<HTMLDivElement>, focus: number | undefined, off: number): void {
  useEffect(() => {
    const box = boxRef.current;
    if (focus == null || focus < 1 || !box) return;
    const scroll = box.querySelector<HTMLElement>('.mg__scroll');
    const th = focus >= off ? box.querySelector<HTMLElement>(`thead th:nth-child(${focus - off + 2})`) : null;
    const name = box.querySelector<HTMLElement>('thead .mg-name');
    if (!scroll || !th || !name || scroll.scrollWidth <= scroll.clientWidth) return;
    scroll.scrollLeft += th.getBoundingClientRect().left - scroll.getBoundingClientRect().left - name.offsetWidth;
  }, [boxRef, focus, off]);
}
