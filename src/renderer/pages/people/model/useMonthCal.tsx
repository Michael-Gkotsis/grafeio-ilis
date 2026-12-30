// The state and the actions of Στρατιώτες › «Ημερολόγιο μήνα» (main #434, Michael 1/12, 7a).
// Purpose: `useMonthCal`: the month and the platoon (nav params `calmonth`, `calUnit`), the model, the question «Βγάλ' τον
//   από την υπηρεσία;» (`ask`), what a menu choice does (`choose`), the write (`calMark`), «Βάλε τον επόμενο» and the
//   Excel / print export.
// Does NOT: draw (ui/MonthCalView.tsx, ui/CalMenu.tsx) or compute a cell (core/cadre/monthCal.ts).
// Owner layer: renderer/pages/people. Why: everything is written with the existing commands (a status declaration, outs,
//   setSkip through `calMark`), so the Άδειες, the ΗΚΑΙ and the Εξοδούχοι see the same data.
// Covering test: test/month-cal-7a.test.ts.
import { useMemo, useState } from 'react';
import { monthLabel, rangeTxt, shiftMonth } from '../../../../core/cadre/plan';
import { calInUnit, calModel, calMoveInit, calSeats } from '../../../../core/cadre/monthCal';
import type { ISODate } from '../../../../core/lib/dates';
import type { AppState } from '../../../../core/model/state';
import type { Person } from '../../../../core/model/person';
import type { Status } from '../../../../core/model/status';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { nextFor } from '../../../../shared/rules';
import { rkShort } from '../../../entities/person';
import { useNav, useScope, useStore } from '../../../shared/model';
import { useToast, warnN } from '../../../shared/ui';
import { fileWhere } from '../../../shared/lib/folderTail';
import { byOffice } from './calOffices';

/** What a menu choice writes with `calMark`. */
export type CalKind = 'OUT' | 'DN' | 'skip' | 'clear' | 'STAY';
/** A picked span of one soldier. */
export interface CalPick {
  p: Person;
  from: ISODate;
  to: ISODate;
}
/** The open question: the span, what to write, and the seats he holds in it (empty: only the reason of an exception). */
export interface CalAsk {
  pick: CalPick;
  kind: CalKind;
  seats: { date: ISODate; k: string }[];
}
/** What «clear» takes away, in the words of the open functions. */
const clearTxt = (guard: boolean, outs: boolean) =>
  guard && outs ? 'Σβήσιμο εξόδου/εξαίρεσης' : outs ? 'Σβήσιμο εξόδου' : 'Σβήσιμο εξαίρεσης';

/** The words of the toast for each kind. */
export const KIND_TXT: Record<CalKind, string> = {
  OUT: 'Έξοδος',
  DN: 'ΔΝ',
  skip: 'Εξαίρεση από υπηρεσίες',
  clear: 'Σβήσιμο εξόδου/εξαίρεσης',
  STAY: 'Μένει μέσα',
};

/** The month (YYYY-MM) and the platoon from the nav params, and the model of the grid. */
function useCalData() {
  const { state, today } = useStore();
  const nav = useNav();
  const below = !!useScope().office;
  const ym: string = /^\d{4}-\d{2}$/.test(nav.params.calmonth || '') ? nav.params.calmonth : today.slice(0, 7);
  const D = dutyShows(state.settings);
  const base = useMemo(
    () => calModel(state, ym, 'all', D),
    [
      state.people,
      state.guards,
      state.dutyLog,
      state.statuses,
      state.settings,
      state.dutyOnce,
      state.dutyHand,
      state.gone,
      state.outStay,
      state.rules,
      state.nightTraining,
      state.dayPlan,
      state.backFix,
      ym,
    ],
  );
  // the first platoon by default (a fast screen with 150+ soldiers); «Όλη η Ίλη» is the user's choice. One office below
  // opens with everybody, as its button says (the rows are drawn in parts)
  const unit: string =
    nav.params.calUnit === 'all'
      ? 'all'
      : base.units.some((u) => u.id === nav.params.calUnit)
        ? nav.params.calUnit
        : (!below && base.units[0]?.id) || 'all';
  const joined = state.joined;
  const model = useMemo(() => {
    // several offices: no platoons (their numbers repeat); everybody, office by office
    if (joined) return { ...base, unit: 'all', units: [], rows: byOffice(base.rows, joined) };
    return { ...base, unit, rows: unit === 'all' ? base.rows : base.rows.filter((r) => calInUnit(state, r.p, unit)) };
  }, [base, unit, state.settings, joined]);
  return { ym, base, unit: model.unit, model, D };
}

/** The Excel / print export of the month `ym` ('YYYY-MM'); `xl` is the export that runs now. */
function useCalExport(ym: string) {
  const toast = useToast();
  const [xl, setXl] = useState<'' | 'xl' | 'print'>('');
  const exportXl = async (print: boolean) => {
    setXl(print ? 'print' : 'xl');
    try {
      const r = await window.api.exportMonthCal(ym, print);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print)
        toast({
          text: 'Βγήκε ' + fileWhere(r.file) + ': ημερολόγιο μήνα ' + monthLabel(ym).toLowerCase() + '.',
        });
    } finally {
      setXl('');
    }
  };
  return { xl, exportXl };
}

/** «Σβήσε καταστάσεις και άδειες»: the statuses of the span are cut out (one command, one undo). */
function useClearStatuses() {
  const { run, undoMark } = useStore();
  const toast = useToast();
  return async (pk: CalPick) => {
    const ns = await run({ t: 'clearStatuses', pid: pk.p.id, from: pk.from, to: pk.to }, false);
    if (ns)
      toast({ text: rkShort(pk.p) + ': σβήστηκαν καταστάσεις και άδειες ' + rangeTxt(pk), actions: [undoMark()] });
  };
}

/** Everything the «Ημερολόγιο μήνα» shows and does. */
export function useMonthCal() {
  const { state, today, run, undoMark } = useStore();
  const nav = useNav();
  const toast = useToast();
  const d = useCalData();
  const [ask, setAsk] = useState<CalAsk | null>(null);
  const [fix, setFix] = useState<Status | null>(null);
  // «Κίνηση δύναμης…» (main #463): the move dialog with the days of the span
  const [mvAt, setMvAt] = useState<{ p: Person; init: ReturnType<typeof calMoveInit> } | null>(null);
  const { xl, exportXl } = useCalExport(d.ym);
  const clearStatuses = useClearStatuses();
  const go = (n: number) =>
    nav.set({ calmonth: shiftMonth(d.ym, n) === today.slice(0, 7) ? undefined : shiftMonth(d.ym, n) });
  // the empty seats get the next one of the fairness order (nextFor, as «Επόμενος» on «Θέσεις»)
  const refill = async (seats: { date: ISODate; k: string }[], st0: AppState) => {
    let st = st0;
    let n = 0;
    for (const x of seats) {
      const pid = nextFor(st, x.date, x.k, []);
      if (!pid) continue;
      const r = await run({ t: 'assign', date: x.date, k: x.k, pid }, false);
      if (r) {
        st = r;
        n++;
      }
    }
    toast({
      text: n
        ? 'Μπήκαν ' + n + ' από ' + seats.length + ' στις κενές θέσεις'
        : 'Δεν υπάρχει άλλος που να επιτρέπεται στις κενές θέσεις',
      actions: n ? [undoMark()] : [],
    });
  };
  // the write; with `free` he first leaves the seats he holds in the span
  const apply = async (pk: CalPick, kind: CalKind, free: boolean, reason?: string) => {
    const seats = free ? calSeats(state, pk.p.id, pk.from, pk.to) : [];
    const why = reason?.trim();
    const ns = await run(
      {
        t: 'calMark',
        pid: pk.p.id,
        from: pk.from,
        to: pk.to,
        kind,
        ...(why ? { why } : {}),
        ...(free ? { free: true } : {}),
      },
      false,
    );
    if (!ns) return;
    const acts = [undoMark()];
    const said = d.D.guard ? seats.length : 0;
    if (said) acts.unshift({ label: 'Βάλε τον επόμενο', fn: () => refill(seats, ns) });
    const out = said
      ? ' · βγήκε από ' +
        seats.length +
        (seats.length === 1 ? ' υπηρεσία (η θέση μένει κενή)' : ' υπηρεσίες (οι θέσεις μένουν κενές)')
      : '';
    const what = kind === 'clear' ? clearTxt(d.D.guard, d.D.outs) : KIND_TXT[kind];
    toast({ text: rkShort(pk.p) + ': ' + what.toLowerCase() + ' ' + rangeTxt(pk) + out, actions: acts });
  };
  const choose = (pk: CalPick, op: string, close: () => void, st?: Status) => {
    close();
    if (op === 'leave') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to, cat: 'abs' });
    else if (op === 'med') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to, cat: 'med' });
    else if (op === 'other') nav.declare({ pids: [pk.p.id], from: pk.from, to: pk.to });
    else if (op === 'mv') setMvAt({ p: pk.p, init: calMoveInit(state, pk.from, pk.to) });
    else if (op === 'edit' && st) setFix(st);
    else if (op === 'clearSt') clearStatuses(pk);
    else {
      const kind = op as CalKind;
      const seats = kind === 'clear' ? [] : calSeats(state, pk.p.id, pk.from, pk.to);
      // «Υπηρεσίες» closed: no question about the seats; the only answer of the question is taken (he leaves them)
      if ((seats.length && d.D.guard) || kind === 'skip') setAsk({ pick: pk, kind, seats });
      else apply(pk, kind, seats.length > 0);
    }
  };
  return { ...d, ask, setAsk, fix, setFix, mvAt, setMvAt, xl, go, apply, choose, exportXl };
}

/** What {@link useMonthCal} returns. */
export type MonthCal = ReturnType<typeof useMonthCal>;
