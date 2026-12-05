// Έντυπα › form page, step 4 «Ποιοι μπαίνουν»: what the step shows for a table and the changes of its filters: from
// where, the filter groups (Ή), how many (all, the first, random), the order.
// Purpose: `useStepPick`, `StepPickProps`, `StepPickModel`, `setFrom`, `setMode`, `toggle`, `gval`, `gWords`.
// Does NOT: decide who is in (core/reports `candidates`, model/usePick.ts) or draw anything (ui/steps/StepPick.tsx).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`StepPick`) with the same logic.
// Covering test: test/rep-page.test.ts, test/reports-conds.test.ts.
import { useMemo, useState } from 'react';
import { blocksOf } from '../../../../shared/domain';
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
  const gCount = useMemo(
    () =>
      multi
        ? gs.map(
            (g) =>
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
                p.d,
              ).length,
          )
        : [],
    [state, pk, p.d],
  );
  const copyG = (gi: number) => {
    upd({ pick: addGroup(pk, gi) });
    setOpenG(gs.length);
  };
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
    soldiers: r.kind !== 'cadre',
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
          eke: pk.eke,
        }
      : { mode, n: mode === 'all' ? pk.n : pk.n || 10 },
  );
}
