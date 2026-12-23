// The three small live papers of step 5: which header each one shows, and the piece being edited.
//
// Purpose: `LIVE_PAPERS` (ΗΚΑΙ/ΗΚΑΛ, ΦΡΟΥΡΑ, Ημερήσια Διαταγή: the first three of the main papers), `liveZones` (the own header on a
//   ticked paper, «Όπως σήμερα» on the others), `pieceWord` (what a piece says on the small paper).
// Does NOT: draw (ui/HeadLive.tsx), read the saved settings or render a real form: the real papers are made by the exports.
// Owner layer: renderer/features/first-start. Why: PB.1b (mockup A5): «Όσα δεν τσεκάρεις μένουν «Όπως σήμερα»», so an unticked
//   paper must show the old three lines while the ticked ones change at each press.
// Covering test: test/pb1-first-start-ui.test.ts.
import type { HeadItem, HeadZones } from '../../../../core/forms/docHead';
import type { SigForm } from '../../../../core/model/documents';
import { headBase } from './headStart';
import { paperShown } from '../../../shared/lib/sectionRules';
import { shownOf, type FirstDraft } from './draft';
import { paperCode } from './texts';

/** One small paper: the form of the header tick and the title written on it. */
export interface LivePaper {
  form: SigForm;
  title: string;
  /** The words of the small body under the title («table» = a few rows, «text» = numbered lines). */
  body: 'table' | 'text';
}

/** The three papers of mockup A5, in order. */
export const livePapers = (d: FirstDraft): LivePaper[] => {
  const all: LivePaper[] = [
    { form: 'hkai', title: paperCode(d.kind), body: 'table' },
    { form: 'froura', title: 'ΦΡΟΥΡΑ', body: 'table' },
    { form: 'hd', title: 'ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ', body: 'text' },
  ];
  return all.filter((p) => paperShown(shownOf(d), p.form));
};

/** The boxes this paper shows: the own header when the user chose it and ticked this paper, else «Όπως σήμερα». */
export const liveZones = (d: FirstDraft, form: SigForm): HeadZones =>
  d.heads === 'own' && d.headForms.includes(form) ? d.headZ : headBase(d);

/** What the piece writes on the small paper (a gap and an empty line have none). */
export function pieceWord(it: HeadItem, place: string, day: string): string {
  if (it.k === 'text') return it.t;
  if (it.k === 'date') return (place.trim() || 'Τόπος') + ', ' + day;
  return '';
}
