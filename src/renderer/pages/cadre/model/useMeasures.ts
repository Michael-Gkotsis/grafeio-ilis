// The state of Στελέχη › «Ευεργετικά Μέτρα»: the list, the open measure, the two dialogs and the commands.
//
// Purpose: `useMeasures` gives the items of the list (computed once per change), the open one (route param `mid`), the member
//   the «Λήξεις» row pointed at (route param `mcid`, opens his window once and clears itself) and the actions.
// Does NOT: draw anything or hold a rule (core/cadre/measureList.ts, model/measuresView.ts).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12): one scan of the cadre per change, no hook per row.
// Covering test: test/pa4-measures-screen.test.ts.
import { useEffect, useMemo, useState } from 'react';
import { dutyCfgOf, newDutyId } from '../../../../core/cadre/dutyCfg';
import { measureItems, type MeasureItem, type MeasureMember } from '../../../../core/cadre/measureList';
import { readEndDays, warnDaysFor } from '../../../../core/ends/endDays';
import type { MeasureIn, SetMemberMeasureCmd } from '../../../../core/commands/measureCmds';
import type { Cadre } from '../../../../core/model/cadreRecord';
import { useNav, useStore } from '../../../shared/model';
import type { SvcNames } from './measuresView';

/** The window that is open: a measure (new or changed), or a member of the open measure (new or changed). */
export type MeasureAsk = { t: 'measure'; id?: string } | { t: 'member'; cid?: string } | null;

/** Everything the tab reads and calls. */
export function useMeasures() {
  const { state, today, run } = useStore();
  const nav = useNav();
  const [ask, setAsk] = useState<MeasureAsk>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [showEnded, setShowEnded] = useState(false);
  const all = useMemo(
    () => measureItems(state, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.cadreList, state.cadreDutyOf, state.settings.measures, today],
  );
  const items = useMemo(
    () => all.filter((i) => showHidden || !i.hidden || i.members.some((m) => m.state !== 'ended')),
    [all, showHidden],
  );
  const open: MeasureItem = items.find((i) => i.id === nav.params.mid) ?? items[0] ?? all[0];
  const people = useMemo(() => new Map((state.cadreList || []).map((c) => [c.id, c])), [state.cadreList]);
  const svcs = useMemo(() => dutyCfgOf(state.settings).groups.flatMap((g) => g.services), [state.settings]);
  const names: SvcNames = (ids) => ids.map((id) => svcs.find((v) => v.id === id)?.short || id).join(', ');
  const kindWarn = warnDaysFor(readEndDays(state.settings.endDays), 'measure', open?.name);
  // a row of «Λήξεις» («Παράταση…») points at one member: open his window once, then forget the param
  const pointed = nav.params.mcid ? String(nav.params.mcid) : '';
  useEffect(() => {
    if (pointed && open?.members.some((m) => m.cid === pointed)) {
      setAsk({ t: 'member', cid: pointed });
      nav.set({ mcid: undefined });
    }
  }, [pointed, open?.id]);
  const select = (id: string) => nav.set({ mid: id, mcid: undefined });
  // a new measure opens after it is saved: its id is the one the handler gives (`newDutyId` over the stored ids)
  const saveMeasure = async (measure: MeasureIn) => {
    const id =
      measure.id ??
      newDutyId(
        (state.settings.measures || []).map((m) => String(m?.id)),
        'm',
      );
    const ok = !!(await run({ t: 'saveMeasure', measure }));
    if (ok && !measure.id) select(id);
    return ok;
  };
  const setMember = async (c: Omit<SetMemberMeasureCmd, 't' | 'mid'>) =>
    !!(await run({ t: 'setMemberMeasure', mid: open.id, ...c }));
  const free = (item: MeasureItem): Cadre[] => {
    const have = new Set(item.members.map((m: MeasureMember) => m.cid));
    return [...people.values()].filter((c) => c.active && !have.has(c.id));
  };
  return {
    state,
    today,
    items,
    open,
    people,
    svcs,
    names,
    kindWarn,
    ask,
    setAsk,
    showHidden,
    setShowHidden,
    hiddenCount: all.filter((i) => i.hidden).length,
    showEnded,
    setShowEnded,
    select,
    saveMeasure,
    setMember,
    free,
  };
}
