// State of the «ΗΚΑΙ › Άδειες» list.
// Purpose: `useLeaves`, all hooks of `LeavesTab` in the order the screen always called them, and the derived data.
// Does NOT: draw anything (ui/LeavesTab.tsx does).
// Owner layer: renderer/widgets/status-lists. Why: moved verbatim from screens/leaves.ts (Phase 6.0).
// Covering test: test/screens-main.test.ts, test/leaves.test.ts, test/proanaxorisi-overlap.test.ts.
import { useDeferredValue, useMemo, useState } from 'react';
import type { Status } from '../../../../shared/domain';
import { badgeLbl } from '../../../../shared/ranks';
import { awayNow, personMap } from '../../../../shared/rules';
import { useNowMin } from '../../../shared/lib/clock';
import { useNav, useStore } from '../../../shared/model';
import { overlapsOf, type Overlap } from '../../../../core/statuses/overlap';
import { LISTS_TAB } from '../../../features/list-edit';
import { leaveCounts, leaveRows } from './leaveView';

/** All the state and derived data `LeavesTab` draws from. */
export type LeavesModel = ReturnType<typeof useLeaves>;

/** @param kind PA.2: only the leaves with this label in the «Ισχύουν τώρα» tab ('' or missing = all) */
export function useLeaves(kind?: string) {
  const { state, today } = useStore();
  const nav = useNav();
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const view: string = nav.params.leaveTab === 'back' ? 'back' : 'now';
  // PA.1: «Λίστες» is one more value of the same param
  const listsTab = nav.params.leaveTab === LISTS_TAB;
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [times, setTimes] = useState<Status | null>(null);
  const [end, setEnd] = useState<Status | null>(null);
  const [fix, setFix] = useState<Status | null>(null);
  const [ovDlg, setOvDlg] = useState<Overlap | null>(null);
  // came back today and the return time has passed: moves to «Γύρισαν» (Michael 20/10)
  const now = useNowMin();
  const away = (s: Status) => awayNow(s, today, now);
  // who is away now and, apart, who leaves in the next days (the «6» is not 6 people away today, Michael 22/10)
  const [nNow, nSoon] = useMemo(() => leaveCounts(state.statuses, pm, today, away), [state.statuses, today, pm, now]);
  // leave overlaps that still hold (Michael 28/11): one box each above the list
  const overlaps = useMemo(
    () => overlapsOf(state.statuses, today).filter((o) => pm.has(o.pid)),
    [state.statuses, today, pm],
  );
  const list = useMemo(() => {
    const rows = leaveRows({ state, pm, view, today, query: dq, away });
    return kind && view === 'now' ? rows.filter((s) => badgeLbl(s, state.settings.lists) === kind) : rows;
  }, [state.statuses, view, today, dq, pm, state.settings.lists, now, kind]);
  return {
    state,
    today,
    nav,
    pm,
    view,
    listsTab,
    q,
    setQ,
    dq,
    times,
    setTimes,
    end,
    setEnd,
    fix,
    setFix,
    ovDlg,
    setOvDlg,
    overlaps,
    away,
    nNow,
    nSoon,
    list,
  };
}
