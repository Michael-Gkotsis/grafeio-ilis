// State of the «Καταστάσεις: σε ποιες υπηρεσίες μπαίνουν» card: the sections, the counts and the buttons.
// Purpose: `useStat`, the hooks of `StatCard`, in the order the card always called them.
// Does NOT: draw anything (ui/sections/StatCard.tsx) or hold the rules (model/statView.ts).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/stat.ts (Phase 6); hook order is unchanged.
// Covering test: test/settings-stat-view.test.ts, test/screens-settings-guide.test.ts.
import { useMemo } from 'react';
import type { BlockDef, TypeKey } from '../../../../../shared/domain';
import type { UserLists } from '../../../../../shared/ranks';
import { statCellOf, type StatCell, type StatConfig } from '../../../../../shared/stat';
import { useNav, useStore } from '../../../../shared/model';
import { useToast } from '../../../../shared/ui';
import { lyColsOf, useDutyCols } from './dutyCols';
import { statSetMany } from './whoWords';
import {
  cellChange,
  hkChange,
  outChange,
  resetChange,
  statCounts,
  statSections,
  usedMedicals,
  type StatChange,
  type StatRow,
} from './statView';

/**
 * Everything `StatCard` reads and calls.
 * @returns `lists`, `cells`, `out`, the duty columns `cols`, the `sections`, the people `count` per row, `usedMed`,
 *   `nav` and the handlers `setCell`, `setOut`, `setHk`, `resetRow`
 */
export function useStat() {
  const { state, run, today } = useStore();
  const toast = useToast();
  const nav = useNav();
  const lists: UserLists = state.settings.lists || {};
  const cfg: StatConfig = lists.stat || {};
  const cells = cfg.cells || {};
  const out = cfg.out || {};
  const duty = useDutyCols();
  // Λ/Υ and Δ/Υ are columns like the others, after them (as in the Σ.Ι. table)
  const cols = useMemo(() => [...duty, ...lyColsOf(state.settings)], [duty, state.settings]);
  const sections = useMemo(
    () => statSections(lists, cells),
    [lists], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const count = useMemo(() => statCounts(state, today, lists), [state.people, state.statuses, today, lists]);
  // Medicals somebody has: their base type (so their ΗΚΑΙ column) does not change.
  const usedMed = useMemo(() => usedMedicals(state.statuses), [state.statuses]);
  const save = (c: StatChange) =>
    run(
      { t: 'setSettings', settings: { lists: c.next ?? { ...lists, stat: c.stat } }, text: 'Καταστάσεις: ' + c.text },
      false,
    );
  const saved = async (c: StatChange | null) => {
    if (c && (await save(c))) toast({ text: c.toast as string });
  };
  return {
    lists,
    cells,
    out,
    cols,
    sections,
    count,
    usedMed,
    nav,
    setCell: (type: TypeKey, own: string, b: BlockDef, v: StatCell) => saved(cellChange(lists, type, own, b, v)),
    setOut: (type: TypeKey, own: string, ok: boolean) => saved(outChange(lists, type, own, ok)),
    setHk: (r: StatRow, col: string) => saved(hkChange(lists, r, col, cols)),
    resetRow: (type: TypeKey, own: string) => save(resetChange(lists, type, own)),
    /** Many cells of one row in one saved change (the quick buttons and the choices of «Ποιος μπαίνει πού»). */
    setMany: async (type: TypeKey, own: string, target: Map<string, StatCell>) => {
      const change = statSetMany(lists, type, own, cols, target, (l, b) => statCellOf(l, type, own || undefined, b).v);
      if (change) await save(change);
    },
  };
}
