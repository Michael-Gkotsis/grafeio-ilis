// The state of the declaration dialog: every `useState` it has, plus the lists it reads from the settings.
// Purpose: `useDeclareState`, the first part of `useDeclare` (state, the record being corrected, the status list).
// Does NOT: derive anything from the draft (derive.ts), validate or run commands (actions.ts), or draw.
// Owner layer: renderer/features/declare-status. Why: moved verbatim from DeclareStatusDialog; split so each piece
//   stays under the function-size limit. The hooks are still called by one component, in one fixed order.
// Covering test: test/status-fix.test.ts, test/screens-dialogs-forms.test.ts.
import { punKindsOf } from '../../../../core/people/reprimand';
import { soldierGroup } from '../../../../core/statuses/punLevels';
import { useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { ListItem } from '../../../../core/model/lists';
import type { StatusPlan } from '../../../../core/duty/planChange';
import { statSummary } from '../../../../shared/stat';
import {
  TYPES,
  blocksOf,
  type AppState,
  type BlockDef,
  type Person,
  type Status,
  type TypeKey,
} from '../../../../shared/domain';
import { personMap } from '../../../../shared/rules';
import { listOf, listRows, medKinds, moveStays } from '../../../../shared/ranks';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { readyKinds } from '../../../entities/leave-limit';
import { initialDraft, type DeclareDraft, type DeclareInitial } from './draft';
import { openPicks } from './openWords';
import { ORDER_STATUS_FIRST, statusPicks, type StatusPick } from './statusPicks';
import type { DeclareError } from './types';

/** The part of the dialog that React owns. */
export interface DeclareState {
  store: ReturnType<typeof useStore>;
  toast: ReturnType<typeof useToast>;
  nav: ReturnType<typeof useNav>;
  /** People by id, rebuilt on every render as before. */
  pm: Map<number, Person>;
  /** The text in the search box of step 1 (no name chosen yet = «Διάλεξε όνομα από τη λίστα»). */
  typed: MutableRefObject<string>;
  /** The record being corrected («Διόρθωση…»), if the dialog was opened with `replace`. */
  fix: Status | undefined;
  /** «Παράταση…» of a leave (P-137): the correction window with its own words and the end date in focus. */
  extend: boolean;
  /** The state without the record being corrected: the plan is made on it. */
  base: AppState;
  /** True when the dialog starts at the status (opened from a status button, no people yet). */
  statusFirst: boolean;
  /** The step numbers in the order they are shown. */
  order: number[];
  step: number;
  setStep: (n: number) => void;
  unlock: boolean;
  setUnlock: (v: boolean) => void;
  ack: boolean;
  setAck: (v: boolean) => void;
  cmd: DeclareDraft;
  setCmd: (f: (c: DeclareDraft) => DeclareDraft) => void;
  err: DeclareError | null;
  setErr: (e: DeclareError | null) => void;
  /** Leave overlap (Michael 28/11): the absences the new one overlaps, asked after the warning; empty = no question. */
  ovAsk: StatusPlan['overlaps'];
  setOvAsk: (o: StatusPlan['overlaps']) => void;
  /** The new leave shows in the grids on the overlapping days (the default). */
  topNew: boolean;
  setTopNew: (v: boolean) => void;
  /** PR 2.5 (P-053): «Έως» holds a day that cannot be used; «Συνέχεια» stays closed. */
  toBad: boolean;
  setToBad: (v: boolean) => void;
  /** PR 2.5 (P-257): the open hospital closes when the new absence starts (the first choice, when it is offered). */
  closeIt: boolean;
  setCloseIt: (v: boolean) => void;
  /** PR 2.5 (P-237): the outs of the days of the new state leave with it (ticked by default). */
  dropOuts: boolean;
  setDropOuts: (v: boolean) => void;
  /** Changes fields of the draft and clears the error, the warning confirmation and the overlap question. */
  set: (patch: Partial<DeclareDraft>) => void;
  meds: ListItem[];
  picks: StatusPick[];
  medSel: string[];
  setMedSel: (keys: string[]) => void;
  q: string;
  setQ: (s: string) => void;
  catF: string;
  setCatF: (c: string) => void;
  picked: boolean;
  setPicked: (v: boolean) => void;
  /** G1 part 3: the man whose permission «Επίτρεψέ του να περάσει το όριο…» is open, or null. */
  permit: number | null;
  setPermit: (pid: number | null) => void;
}

/**
 * The questions under the warning of step 3: the leave overlap (Michael 28/11) and its answers, «Κλείσε το νοσοκομείο»
 * (P-257), «Βγάλε τις εξόδους…» (P-237), and whether «Έως» holds a day that cannot be used (P-053).
 */
function useOverlapAsk() {
  const [ovAsk, setOvAsk] = useState<StatusPlan['overlaps']>([]);
  const [topNew, setTopNew] = useState(true);
  const [closeIt, setCloseIt] = useState(false);
  const [dropOuts, setDropOuts] = useState(true);
  const [toBad, setToBad] = useState(false);
  // G1 part 3: the man whose permission «Επίτρεψέ του να περάσει το όριο…» is open
  const [permit, setPermit] = useState<number | null>(null);
  return { permit, setPermit, ovAsk, setOvAsk, topNew, setTopNew, closeIt, setCloseIt, dropOuts, setDropOuts, toBad, setToBad };
}

/**
 * Every status the declaration offers: leaves, penalties, the user's medical kinds and the move reasons that keep a man
 * in (P-058). Only those of open functions, and always the kind of the record being corrected (`fix`).
 */
function usePicks(
  settings: AppState['settings'],
  punKinds: string[],
  leaveKinds: string[],
  meds: ListItem[],
  fix: Status | undefined,
  pro: boolean,
) {
  return useMemo(() => {
    const bl = (blocksOf(settings) || settings.blocks) as BlockDef[];
    const lists = settings.lists;
    const moves = listRows(lists, 'moveWhys')
      .filter((r) => !r.builtin && !r.hidden && moveStays(r.name, lists))
      .map((r) => r.name);
    const picks = statusPicks(punKinds, leaveKinds, meds, (x) => statSummary(x, bl, lists), moves, readyKinds(settings), pro);
    return openPicks(settings, picks, fix);
  }, [settings, fix, pro]);
}

/** ΕΠΟΠ have other main penalties than conscripts (ΠΔ 48/2022, άρθρα 42, 43): true when everybody chosen is one. */
function allPro(pids: number[], pm: Map<number, Person>, lists: AppState['settings']['lists']): boolean {
  return pids.length > 0 && pids.every((pid) => pm.has(pid) && soldierGroup(pm.get(pid)!, lists) === 'epop');
}

/** All the dialog's state hooks, in the order they had in the component. */
export function useDeclareState(initial: DeclareInitial): DeclareState {
  const store = useStore();
  const { state, today } = store;
  const toast = useToast();
  const nav = useNav();
  const pm = personMap(state.people);
  const fix = initial.replace ? state.statuses.find((x) => x.id === initial.replace) : undefined;
  const base = useMemo(
    () => (fix ? { ...state, statuses: state.statuses.filter((x) => x !== fix) } : state),
    [state, fix],
  );
  // why: from a person's card the dialog starts at the status (Michael, 18/10)
  const statusFirst = !!initial.cat && !initial.pids?.length;
  const order = statusFirst ? ORDER_STATUS_FIRST : [1, 2, 3, 4];
  const [step, setStep] = useState(() => (initial.pids?.length ? (initial.type ? 3 : 2) : statusFirst ? 2 : 1));
  const [unlock, setUnlock] = useState(false);
  const [ack, setAck] = useState(false);
  const punKinds = punKindsOf(state.settings.lists);
  const leaveKinds = listOf(state.settings.lists, 'leaveKinds', { border: !!state.settings.border });
  const [cmd, setCmd] = useState(() => initialDraft(initial, today, leaveKinds, punKinds));
  const [err, setErr] = useState<DeclareError | null>(null);
  const ov = useOverlapAsk();
  const set = (patch: Partial<DeclareDraft>) => {
    setCmd((c) => ({
      ...c,
      ...patch,
      ...(patch.type ? { kind: patch.type === 'LEAVE' ? leaveKinds[0] : punKinds[0] } : {}),
    }));
    setErr(null);
    setAck(false);
    ov.setOvAsk([]);
  };
  // the user's own medical kinds (Ρυθμίσεις › Λίστες): next to the built-in ones, with the built-in type and their name as the kind
  const meds = medKinds(state.settings.lists);
  const pro = allPro(cmd.pids, pm, state.settings.lists);
  const picks = usePicks(state.settings, punKinds, leaveKinds, meds, fix, pro);
  // medical: one or more together for the same reason, each written on its own line in the Excel (Michael, 18/10)
  const [medSel, setMedSel] = useState<string[]>(() =>
    initial.type && TYPES[initial.type as TypeKey]?.cat === 'med'
      ? [meds.some((m) => m.like === initial.type && m.name === initial.kind) ? 'm:' + initial.kind : initial.type]
      : [],
  );
  const [q, setQ] = useState('');
  const [catF, setCatF] = useState<string>(initial.cat || '');
  const [picked, setPicked] = useState(!!initial.type);
  return {
    store,
    toast,
    nav,
    pm,
    typed: useRef(''),
    fix,
    extend: !!initial.extend && !!fix,
    base,
    statusFirst,
    order,
    step,
    setStep,
    unlock,
    setUnlock,
    ack,
    setAck,
    cmd,
    setCmd,
    err,
    setErr,
    ...ov,
    set,
    meds,
    picks,
    medSel,
    setMedSel,
    q,
    setQ,
    catF,
    setCatF,
    picked,
    setPicked,
  };
}
