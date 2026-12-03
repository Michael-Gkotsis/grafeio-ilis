// State of the «Επικάλυψη αδειών» dialog of «Άδειες».
// Purpose: `useOverlapDialog`: which leave of an overlap the user picks, the options and the save (`setLeaveTop`).
// Does NOT: draw anything (ui/OverlapBox.tsx does) or find the overlaps (core/statuses/overlap.ts does).
// Owner layer: renderer/widgets/status-lists. Why: Michael 28/11: «Άλλαξε…» on each overlap box.
// Covering test: test/proanaxorisi-overlap.test.ts.
import { useState } from 'react';
import { dm } from '../../../../shared/dates';
import { personMap } from '../../../../shared/rules';
import { statusLbl } from '../../../../shared/ranks';
import type { Overlap } from '../../../../core/statuses/overlap';
import { rkShort } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { leaveSpan } from './leaveView';

/** All the state and derived data `OverlapDialog` draws from. */
export type OverlapDialogModel = ReturnType<typeof useOverlapDialog>;

/**
 * @param ov the overlap; its first status is the one the grids show now
 * @param onClose called after the save (or at once when nothing changed)
 */
export function useOverlapDialog(ov: Overlap, onClose: () => void) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const p = personMap(state.people).get(ov.pid)!;
  const lists = state.settings.lists;
  const [pick, setPick] = useState(ov.list[0].id);
  const shown = ov.list[0].id;
  const save = async () => {
    if (pick !== shown && !(await run({ t: 'setLeaveTop', id: pick }, false))) return;
    onClose();
    if (pick !== shown)
      toast({
        text: 'Στα πλέγματα φαίνεται ' + statusLbl(ov.list.find((x) => x.id === pick)!, lists) + ' για ' + rkShort(p),
        actions: [undoMark()],
      });
  };
  const range = ov.from === ov.to ? dm(ov.from) : dm(ov.from) + '–' + dm(ov.to);
  const opts = ov.list.map((x) => ({
    key: x.id,
    title: statusLbl(x, lists) + ' ' + leaveSpan(x),
    sub: x === ov.list[0] ? 'Φαίνεται τώρα' : 'Φαίνεται μόνο στις μέρες που δεν επικαλύπτονται',
  }));
  return { p, pick, setPick, save, range, opts };
}
