// The state and the run of the «Συμπλήρωσε τον μήνα…» dialog (Υπηρεσίες › Θέσεις).
// Purpose: `useMonthFill`: the choice (rest of the month / next month / own range), the progress and `start`, which fills
//   one day at a time with a pause between the days, then sends ONE command `fillMonth` (one undo, also after «Σταμάτα»).
// Does NOT: decide the days or fill a day (core/cadre/monthFill.ts) or draw (ui/MonthFillDialog.tsx).
// Owner layer: renderer/pages/guard. Why: port of main #427 (Michael 1/12), split from the dialog markup to keep each
//   function short.
// Covering test: test/month-fill.test.ts.
import { useMemo, useRef, useState } from 'react';
import { addDays, dm, type ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { emptySeats, fillStep, monthDays, monthRange, type MonthKind } from '../../../../core/cadre/monthFill';
import { monthSpread, spreadLines } from '../../../../core/cadre/monthSpread';
import { fillFailText } from '../../../../core/duty/fillFail';
import { freshSeats } from '../../../../core/duty/noDutyYet';
import { useFillRooms } from '../../../features/fill-rooms';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** One filled day: seats filled, seats left empty and the warnings of the day. */
export interface FillDone {
  date: ISODate;
  n: number;
  empty: number;
  warn: string[];
}

/** The end of the run: how fair the month is, and the men out of the range with the reason (PR 1.3). */
export interface FillSpread {
  head: string;
  out: string[];
}

/** What the end of a run says: «Σταμάτα» was pressed, the spread, and the seats that went to men with no duty yet (PR 2.4). */
export interface FillEnd {
  stopped: boolean;
  spread: FillSpread | null;
  fresh: { n: number; m: number };
}
const NO_END: FillEnd = { stopped: false, spread: null, fresh: { n: 0, m: 0 } };

/** «1 μέρα» / «3 μέρες». */
export const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

// A pause between two days: the screen draws the bar and reads a click on «Σταμάτα».
const pause = () => new Promise<void>((r) => setTimeout(r, 0));

// Fills `dates` one day after the other (each day sees the days before it) until `stop` is set; `onStep` gets the
// days so far and about how many seconds are left.
async function fillDays(
  state: AppState,
  dates: ISODate[],
  rooms: readonly number[],
  stop: { current: boolean },
  onStep: (list: FillDone[], left: number) => void,
) {
  let st = state;
  const filled: ISODate[] = [];
  const list: FillDone[] = [];
  const t0 = Date.now();
  // ordered await: the pause lets the screen draw between two days
  for (const d of dates) {
    if (stop.current) break;
    const r = fillStep(st, d, rooms); // only from the rooms picked in the dialog (P-242 a)
    st = r.state;
    filled.push(d);
    list.push({ date: d, n: r.n, empty: r.empty, warn: r.warn });
    onStep([...list], Math.round((((Date.now() - t0) / list.length) * (dates.length - list.length)) / 1000));
    await pause();
  }
  return { state: st, filled, list, spread: spreadOf(st, dates[0], filled[filled.length - 1]) };
}

// `fillDays`, but an error inside a day goes to `onFail` (Greek text) and the answer is null: nothing is sent (PR 1.4).
async function fillDaysSafe(
  state: AppState,
  dates: ISODate[],
  rooms: readonly number[],
  stop: { current: boolean },
  set: { setDone: (list: FillDone[]) => void; setLeft: (left: number) => void },
  onFail: (text: string) => void,
) {
  try {
    return await fillDays(state, dates, rooms, stop, (list, left) => {
      set.setDone(list);
      set.setLeft(left);
    });
  } catch (e) {
    onFail(fillFailText(e));
    return null;
  }
}

// The spread over every day from the first day of the range to the last day filled (hand seats and past fills count).
function spreadOf(st: AppState, from: ISODate, last: ISODate | undefined): FillSpread | null {
  if (!last) return null;
  const dates: ISODate[] = [];
  for (let d = from; d <= last; d = addDays(d, 1)) dates.push(d);
  return spreadLines(monthSpread(st, dates), st.rules.restDays || 0);
}

// The three choices of days, the one picked and how many empty seats it has.
function useRanges(state: AppState, today: ISODate, kind: MonthKind, from: ISODate, to: ISODate) {
  const rest = useMemo(() => monthRange(state, 'rest', today), [state, today]);
  const next = useMemo(() => monthRange(state, 'next', today), [state, today]);
  const own = useMemo(() => monthRange(state, 'own', today, { from, to }), [state, today, from, to]);
  const cur = kind === 'rest' ? rest : kind === 'next' ? next : own;
  const seats = useMemo(() => cur.dates.reduce((a, d) => a + emptySeats(state, d), 0), [cur, state]);
  return { rest, next, cur, seats };
}

/**
 * @param onDone gets the state before and after and the filled days, for the «Μετρά για 1» question
 */
export function useMonthFill(onDone: (before: AppState, after: AppState, dates: ISODate[]) => void) {
  const { state, today, run, undoMark } = useStore();
  const toast = useToast();
  const [kind, setKind] = useState<MonthKind>('rest');
  const [from, setFrom] = useState<ISODate>(today);
  const [to, setTo] = useState<ISODate>(today);
  const [phase, setPhase] = useState<'pick' | 'run' | 'done'>('pick');
  const [done, setDone] = useState<FillDone[]>([]);
  const [total, setTotal] = useState(0);
  const [left, setLeft] = useState<number | null>(null);
  const [end, setEnd] = useState<FillEnd>(NO_END);
  const fr = useFillRooms();
  const [back, setBack] = useState<{ label: string; fn: () => void } | null>(null);
  const stop = useRef(false);
  const { rest, next, cur, seats } = useRanges(state, today, kind, from, to);

  // Sends the filled days as one command; the toast says that one undo takes it all back.
  const send = async (st: AppState, filled: ISODate[], list: FillDone[]) => {
    const { days, cadreList } = monthDays(state, st, filled);
    if (!days.length) return;
    // the warnings of each day (permanent person, limit, holiday…) with the date, as in the plain auto-fill
    const warn = list.flatMap((x) => x.warn.map((w) => dm(x.date) + ' ' + w));
    const ns = await run(
      { t: 'fillMonth', days, ...(cadreList ? { cadreList } : {}), ...(warn.length ? { warn } : {}) },
      false,
    );
    if (!ns) return;
    onDone(state, ns, filled);
    const mark = undoMark(); // «Πάρ' το πίσω»: marked right after the command ran
    setBack(mark);
    toast({
      text: 'Συμπληρώθηκαν ' + plural(days.length, 'μέρα', 'μέρες') + '. Όλο μαζί αναιρείται με μία αναίρεση.',
      actions: [mark],
    });
  };

  const start = async () => {
    if (!cur.dates.length || cur.error) return;
    stop.current = false;
    setPhase('run');
    setDone([]);
    setTotal(cur.dates.length);
    setLeft(null);
    const bad = (text: string) => toast({ tone: 'bad', title: 'Δεν έγινε.', text });
    const r = await fillDaysSafe(state, cur.dates, fr.onlyRooms, stop, { setDone, setLeft }, bad);
    if (!r) return setPhase('pick'); // nothing was sent: the state is as before
    const stopped = stop.current && r.filled.length < cur.dates.length;
    setEnd({ stopped, spread: r.spread, fresh: freshSeats(state, r.state, r.filled) }); // P-261
    await send(r.state, r.filled, r.list);
    setPhase('done');
  };

  return {
    state,
    today,
    kind,
    setKind,
    from,
    setFrom,
    to,
    setTo,
    phase,
    done,
    total,
    left,
    ...end,
    back,
    fr,
    rest,
    next,
    cur,
    seats,
    start,
    stopNow: () => {
      stop.current = true;
    },
  };
}

/** What {@link useMonthFill} returns. */
export type MonthFill = ReturnType<typeof useMonthFill>;
