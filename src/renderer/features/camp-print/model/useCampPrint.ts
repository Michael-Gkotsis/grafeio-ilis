// The state of the window «Εκτύπωση στρατοπέδου»: which sketches, what shows, the preview and the print.
//
// Purpose: `useCampPrint` = everything the window draws and does; `paperOf`, `whyNot`.
// Does NOT: draw (ui/) or make a file (main does).
// Owner layer: renderer/features/camp-print. Covering test: test/camp-print-window.test.ts.
import { useMemo, useState } from 'react';
import type { CampPaper, CampShow } from '../../../../core/camp/paper';
import type { CampPlan } from '../../../../core/camp/types';
import type { ISODate } from '../../../../core/lib/dates';
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { usePrintExport, usePrintPreview } from '../../../shared/model/usePrintOut';
import { sketchPictures } from './pictures';
import type { DrawSketch } from './types';

/** The job of the window; `ticked` null = all sketches, and `pics` are added later. */
export const paperOf = (
  plans: readonly CampPlan[],
  ticked: readonly string[] | null,
  show: CampShow,
  day: ISODate,
  cadre: boolean,
): CampPaper => ({
  plans: plans.flatMap((p) => (!ticked || ticked.includes(p.id) ? [p.id] : [])),
  day,
  show,
  pics: [],
  ...(!cadre && { noCadre: true as const }),
});

/** Why nothing can be printed, or '' when it can. */
export const whyNot = (paper: CampPaper): string => (paper.plans.length ? '' : 'Διάλεξε σχέδιο');

export function useCampPrint(draw: DrawSketch, plans: readonly CampPlan[], planId: string, day: ISODate) {
  const { state } = useStore();
  // the window starts with the sketch on screen
  const [ticked, setTicked] = useState<string[] | null>([planId]);
  const [show, setShow] = useState<CampShow>('names');
  const make = useMemo(() => sketchPictures(draw, plans), [draw, plans]);
  const paper = paperOf(plans, ticked, show, day, fnShown(state.settings, 'cadre'));
  const why = whyNot(paper);
  const preview = usePrintPreview(state, paper, why, make, (full) => window.api.campPreview(full));
  const out = usePrintExport(state, paper, make, (full) => window.api.campPrint(full));
  return { show, setShow, ticked: paper.plans, setTicked, preview, why, busy: out.busy, run: out.run };
}
