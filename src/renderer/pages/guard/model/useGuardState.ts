// The small state of the «Υπηρεσίες» day: the «παρά τον κανόνα» question, skipped people, the unlocked days, the
// dialogs and the open blocks.
// Purpose: `useGuardState`, the `useState`s of the screen after the data, in the order the screen always called them.
// Does NOT: place anybody (model/useGuardActions.ts) or draw (ui/).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); hook order is unchanged
//   (force, skipped, reset effect, unlocked, add, clear, fixed, fold); then «Συμπλήρωσε τον μήνα…» (main #427) and
//   «Αλλαγή μέσα στην περίοδο» (main #435).
// Covering test: test/screens-main.test.ts, test/guard-page-view.test.ts.
import { useEffect, useState } from 'react';
import type { Person, Phase } from '../../../../shared/domain';
import type { GuardBase } from './useGuardBase';

/** The question «Βάλε τον … παρά τον κανόνα;»: the seat, the person, the rule, the reason typed and what it does. */
export interface Force {
  k: string;
  p: Person;
  why: string;
  reason: string;
  swapWith?: string;
  move?: string;
}

/**
 * «Αλλαγή μέσα στην περίοδο» of «Ίδια άτομα για Χ μέρες» (main #435): the change by hand that waits for «Μόνο αυτή τη
 * μέρα» or «Ως το τέλος της περιόδου»; `left` = the days to the end of the period.
 */
export interface StayAsk {
  k: string;
  pid: number;
  instead?: number;
  reason?: string;
  move?: string;
  /** PR 2.19: the man has an exit that day, taken away with the choice. */
  dropOut?: boolean;
  left: number;
  /** «Ως το τέλος» was pressed and the question about the names that go out is open (features/stay-put). */
  confirm?: boolean;
}

/**
 * @param b the base hooks of the screen
 * @returns the states with their setters, `locked` (an old day that is not unlocked) and `flip` (fold a card)
 */
export function useGuardState(b: GuardBase) {
  const { date, today } = b;
  const [force, setForce] = useState<Force | null>(null);
  const [skipped, setSkipped] = useState<Record<string, number[]>>({});
  useEffect(() => setSkipped({}), [date]);
  // Old days are locked, so the duty check is not changed by mistake; they unlock for a correction.
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  const locked = date < today && !unlocked[date];
  const [addOpen, setAddOpen] = useState(false);
  const [clearAsk, setClearAsk] = useState(false);
  const [phaseTo, setPhaseTo] = useState<Phase | null>(null); // the duty form the user picked, asked before it changes (P-191)
  const [fixedOpen, setFixedOpen] = useState<string | false>(false); // id of the service whose permanent person you set
  // Cards that fold: full blocks closed, with empty seats open. What you change by hand stays while you work.
  const [fold, setFold] = useState<Record<string, boolean>>({});
  const flip = (id: string, open: boolean) => setFold((f) => ({ ...f, [id]: !open }));
  const [monthOpen, setMonthOpen] = useState(false); // «Συμπλήρωσε τον μήνα…» dialog
  const [stayAsk, setStayAsk] = useState<StayAsk | null>(null); // «Ίδια άτομα»: a change inside the period (main #435)
  const [pickK, setPickK] = useState<string | null>(null); // the seat whose picker «Ποιος μπαίνει στη θέση;» is open
  return {
    force,
    setForce,
    skipped,
    setSkipped,
    unlocked,
    setUnlocked,
    locked,
    addOpen,
    setAddOpen,
    clearAsk,
    setClearAsk,
    phaseTo,
    setPhaseTo,
    fixedOpen,
    setFixedOpen,
    fold,
    setFold,
    flip,
    monthOpen,
    setMonthOpen,
    stayAsk,
    setStayAsk,
    pickK,
    setPickK,
  };
}

/** What {@link useGuardState} returns. */
export type GuardState = ReturnType<typeof useGuardState>;
