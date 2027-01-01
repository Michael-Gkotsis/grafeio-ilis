// The state of the window «Εκτύπωση οπλαποθήκης»: the choices, the preview and the three exports.
//
// Purpose: `useArmoryPrint` = everything the window draws and does.
// Does NOT: draw (ui/) or make a file (main does).
// Owner layer: renderer/features/armory-print. Covering test: test/armory-print-window.test.ts.
import { useMemo } from 'react';
import { armoryNow, type WeaponPaper } from '../../../../core/armory/paper';
import { nowHM } from '../../../../core/lib/dates';
import { useStore } from '../../../shared/model';
import { usePrintExport, usePrintPreview } from '../../../shared/model/usePrintOut';
import { listOf, paperOf, tickedKeys, useChoices, whyNot } from './choices';
import { roomPictures } from './pictures';
import type { DrawRoom, PrintStart } from './types';

export function useArmoryPrint(draw: DrawRoom, start?: PrintStart) {
  const { state, today } = useStore();
  const { c, set } = useChoices(start);
  const armory = useMemo(() => armoryNow(state, today, nowHM()), [state, today]);
  const plans = state.weaponPlans ?? [];
  const rows = listOf(plans, armory, c.what);
  const make = useMemo(() => roomPictures(draw), [draw]);
  const paper = paperOf(rows, c, today);
  const why = whyNot(paper);
  const ask = (full: WeaponPaper) => window.api.armoryPreview(full);
  const preview = usePrintPreview(state, paper, why, make, ask);
  const out = usePrintExport(state, paper, make, (full, how) => window.api.armoryExport(full, how));
  return {
    c,
    set,
    rows,
    ticked: tickedKeys(rows, c),
    /** One room only: there is nothing to tick. */
    tick: c.what === 'rack' || plans.length > 1,
    preview,
    why,
    busy: out.busy,
    run: out.run,
  };
}
