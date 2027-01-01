// Έντυπα › form page, step «Ποιοι μπαίνουν»: what the step shows for a table and the changes of its filters: from
// where, the filter groups (Ή), how many (all, the first, random), the order; and what is open on the screen (the
// add list «+ Πρόσθεσε όρο», a condition with many values that has no value yet).
// Purpose: `useStepPick`, `StepPickProps`, `StepPickModel`, `setFrom`, `setMode`, `toggle`, `gval`, `gWords`, and
//   `useKindCounts` (the numbers of «Ποιους αφορά»).
// Does NOT: decide who is in (core/reports `candidates`, model/usePick.ts) or draw anything (ui/steps/StepPick.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`StepPick`) with the same logic.
// Covering test: test/rep-page.test.ts, test/reports-pick-step.test.ts.
import { useCallback, useMemo, useRef, useState } from 'react';
import { blocksOf, type AppState } from '../../../../shared/domain';
import {
  REP_CONDS,
  addGroup,
  candidates,
  condGroups,
  condVal,
  defaultPick,
  isLinked,
  removeGroup,
  setCond,
  type RepPick,
  type Report,
} from '../../../../shared/reports';
import { useStore } from '../../../shared/model';
import { extrasOf, kindCounts, type CountKind, type ExtraId } from './pickRows';
import type { PickModel } from './usePick';

/** Props of `StepPick`. */
export interface StepPickProps {
  /** The form, or a table 2, 3… seen as a form. */
  r: Report;
  upd: (x: Partial<Report>) => void;
  p: PickModel;
  /** A table 2, 3…: no day and no random people. */
  sub?: boolean;
  /** The rows from a list of a «Κενός πίνακας»: everybody who passes goes in. */
  bsrc?: boolean;
}

/** A filter group: the conditions a person must pass and those he must not. */
export interface CondSet {
  need: string[];
  not: string[];
}

/** What a filter says in the group `g`. */
export const gval = (g: CondSet, c: string): 'any' | 'yes' | 'no' =>
  g.need.includes(c) ? 'yes' : g.not.includes(c) ? 'no' : 'any';

/** The filters of the group `g` in words: «παρόντες · χωρίς υπηρεσία». */
export const gWords = (g: CondSet): string =>
  REP_CONDS.filter((c) => g.need.includes(c.id) || g.not.includes(c.id))
    .map((c) => (g.need.includes(c.id) ? c.yes : c.no).toLowerCase())
    .join(' · ');

/** The list with `x` put in, or taken out when it was in. */
export const toggle = <T>(list: T[] | undefined, x: T): T[] => {
  const s = new Set(list || []);
  if (s.has(x)) s.delete(x);
  else s.add(x);
  return [...s];
};

// how many of the base pass the group `g` alone (the number on its card)
const groupCount = (state: AppState, pk: RepPick, g: ReturnType<typeof condGroups>[number], d: string) =>
  candidates(
    state,
    {
      kind: 'people',
      pick: {
        ...pk,
        from: pk.from === 'inactive' ? 'inactive' : 'all',
        noDuty: undefined,
        need: g.need,
        not: g.not,
        or: undefined,
        mode: 'all',
      },
    },
    d,
  ).length;

// the add list «+ Πρόσθεσε όρο»: open for the group `adding` (null = closed), with its search text `q`; `openX` = the
// conditions with many values that the user opened and that have no value yet
function useAddList() {
  const [adding, setAdding] = useState<number | null>(null);
  const [openX, setOpenX] = useState<ExtraId[]>([]);
  const [q, setQ] = useState('');
  return {
    adding,
    openAdd: (gi: number) => {
      setQ('');
      setAdding(gi);
    },
    closeAdd: () => setAdding(null),
    openX,
    showX: (id: ExtraId, on: boolean) =>
      setOpenX((l) => (on ? [...l.filter((x) => x !== id), id] : l.filter((x) => x !== id))),
    q,
    setQ,
  };
}

/**
 * The numbers under the kinds of «Ποιους αφορά», worked out when the step first asks for them and kept by the page
 * while the data and the day stay the same (the step is drawn again each time the user comes back to it).
 */
export function useKindCounts(state: AppState, d: string): () => Record<CountKind, number> {
  const kept = useRef<{ state: AppState; d: string; counts: Record<CountKind, number> } | null>(null);
  return useCallback(() => {
    const k = kept.current;
    if (k && k.state === state && k.d === d) return k.counts;
    const counts = kindCounts(state, d);
    kept.current = { state, d, counts };
    return counts;
  }, [state, d]);
}

/** Everything `StepPick` draws from and calls. */
export type StepPickModel = ReturnType<typeof useStepPick>;

/** The view of step 4 for one table. */
export function useStepPick({ r, upd, p, sub, bsrc }: StepPickProps) {
  const { state } = useStore();
  const pk: RepPick = r.pick;
  const set = (x: Partial<RepPick>) => upd({ pick: { ...pk, ...x } });
  const people = r.kind === 'people' || r.kind === 'weapon';
  const duty = r.kind === 'duty';
  const wmove = r.kind === 'wmove';
  // the filter groups (Ή): one is open at a time; the count = how many of the base pass the group
  const gs = people ? condGroups(pk) : [];
  const multi = gs.length > 1;
  const [openG, setOpenG] = useState(0);
  const og = Math.min(openG, gs.length - 1);
  const gCount = useMemo(() => (multi ? gs.map((g) => groupCount(state, pk, g, p.d)) : []), [state, pk, p.d]);
  const copyG = (gi: number) => {
    upd({ pick: addGroup(pk, gi) });
    setOpenG(gs.length);
  };
  const add = useAddList();
  const soldiers = r.kind !== 'cadre';
  const extras = extrasOf(state, pk, soldiers);
  const delG = (gi: number) => {
    upd({ pick: removeGroup(pk, gi) });
    setOpenG(gi < og ? og - 1 : gi === og ? Math.max(0, gi - 1) : og);
  };
  return {
    r,
    upd,
    p,
    sub,
    bsrc,
    state,
    pk,
    set,
    people,
    status: r.kind === 'status',
    linked: isLinked(r.kind),
    soldiers,
    extras,
    ...add,
    duty,
    wmove,
    counted: !duty && !wmove && !bsrc,
    blockList: (blocksOf(state.settings) || state.settings.blocks).filter((b) => !b.hidden),
    views: state.settings.views || [],
    // soldiers: a base (in the strength / out of it / a list) and filters that work together; cadres: all or present
    fromVal: pk.view ? 'v:' + pk.view : people ? (pk.from === 'inactive' ? 'inactive' : 'all') : pk.from,
    nPass: p.pool.length,
    gs,
    multi,
    og,
    setOpenG,
    gCount,
    copyG,
    delG,
  };
}

/** «Από» / «Στρατιώτες»: the base of the table (`v:<id>` = a saved list). */
export function setFrom({ people, pk, set, upd }: StepPickModel, v: string) {
  if (!people) {
    set(v.startsWith('v:') ? { from: 'all', view: v.slice(2) } : { from: v as RepPick['from'], view: undefined });
    return;
  }
  const kept = setCond(pk, 'present', condVal(pk, 'present')); // the old fields become filters
  upd({
    pick: v.startsWith('v:')
      ? { ...kept, from: 'all', view: v.slice(2) }
      : { ...kept, from: v === 'inactive' ? 'inactive' : 'all', view: undefined },
  });
}

/**
 * «Πόσοι». Random people: by default only those who are present with no duty today and tomorrow (the user can change
 * it).
 */
export function setMode({ people, pk, set }: Pick<StepPickModel, 'people' | 'pk' | 'set'>, mode: RepPick['mode']) {
  const noConds = () => condGroups(pk).every((c) => !c.need.length && !c.not.length);
  set(
    mode === 'random' && pk.mode !== 'random' && people && pk.from === 'all' && !pk.view && noConds()
      ? {
          ...defaultPick('random'),
          n: pk.n || 10,
          si: pk.si,
          rooms: pk.rooms,
          religions: pk.religions,
          eids: pk.eids,
          own: pk.own,
          eke: pk.eke,
        }
      : { mode, n: mode === 'all' ? pk.n : pk.n || 10 },
  );
}
