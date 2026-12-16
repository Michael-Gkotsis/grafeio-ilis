// The own header of step 5 «Επικεφαλίδες»: the draft rules (what «made» means, the ticks, the command part, the live view).
//
// Purpose: `syncHead` (the start follows the 3 lines until the
//   user edits it), `headMade`, `toggleForm`, `headCmd` (the part of the command `firstSetup`), `designHead` (the draft as a
//   `DocHead` for the designer), `papersWord` (words of step 7), `FORM_ROWS` (the 4 main papers and the others of «Πού μπαίνει»).
// Does NOT: draw, save, or store a picture (the designer's `useZonesEdit` stores a picked picture at once through the picture
//   IPC, as «Ρυθμίσεις › Επικεφαλίδες εγγράφων» does; a picture of a wizard that is closed stays unused on disk).
// Owner layer: renderer/features/first-start. Why: PB.1b (Michael 15/12, mockup A5): testable without a render. The save itself
//   is `addHead` + `starAll` of core/forms inside the command (core/commands/handlers/firstSetup.ts).
// @decision PB.1b: a header equal to «Όπως σήμερα» is not saved (`headFor` already treats it as «Όπως σήμερα»), so the
//   step 7 line and the links of A9 treat «Δική μου» that was left unchanged as «not made yet».
// Covering test: test/pb1-first-start.test.ts, test/pb1-first-start-ui.test.ts.
import type { FirstHeadCmd } from '../../../../core/commands/settingsCmds';
import { cloneZones, type DocHead, type HeadZones } from '../../../../core/forms/docHead';
import type { SigForm } from '../../../../core/model/documents';
import { HEAD_FORMS } from '../../../entities/doc-head';
import type { FirstDraft } from './draft';
import { HEAD_PAPERS, OWN_HEAD_NAME, headBase } from './headStart';

const same = (a: HeadZones, b: HeadZones): boolean => JSON.stringify(a) === JSON.stringify(b);

/** After a change of the draft: a header the user did not touch follows the new unit lines (kind change, step 4). */
export function syncHead(prev: FirstDraft, next: FirstDraft): FirstDraft {
  if (prev.unit === next.unit || !same(prev.headZ, headBase(prev))) return next;
  return { ...next, headZ: headBase(next) };
}

/** True when the user chose «Δική μου» and the boxes differ from «Όπως σήμερα». */
export const headMade = (d: FirstDraft): boolean => d.heads === 'own' && !same(d.headZ, headBase(d));

/** The tick of a paper on or off. */
export const toggleForm = (d: FirstDraft, f: SigForm): FirstDraft => ({
  ...d,
  headForms: d.headForms.includes(f) ? d.headForms.filter((x) => x !== f) : [...d.headForms, f],
});

/** The part `head` of the command `firstSetup`, or `undefined` when no own header was made. */
export const headCmd = (d: FirstDraft): FirstHeadCmd | undefined =>
  headMade(d)
    ? { name: OWN_HEAD_NAME, z: cloneZones(d.headZ), forms: HEAD_FORMS.filter((f) => d.headForms.includes(f)) }
    : undefined;

/** The draft as a header the designer parts can draw (`id` is never saved: the command makes the real one). */
export const designHead = (d: FirstDraft): DocHead => ({ id: 'draft', name: OWN_HEAD_NAME, z: d.headZ });

/** The rows of «Πού μπαίνει»: the 4 main papers first, then the others (folded behind «+ N ακόμα»). */
export const FORM_ROWS = {
  main: HEAD_PAPERS,
  rest: HEAD_FORMS.filter((f) => !HEAD_PAPERS.includes(f)),
};

/** «σε 4 χαρτιά» for step 7. */
export const papersWord = (n: number): string => (n === 1 ? 'σε 1 χαρτί' : 'σε ' + n + ' χαρτιά');
