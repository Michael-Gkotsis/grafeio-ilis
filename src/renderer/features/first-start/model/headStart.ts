// Where the own header of step 5 starts: «Όπως σήμερα» of the typed unit lines, the name and the papers ticked first.
//
// Purpose: `HEAD_PAPERS`, `OWN_HEAD_NAME`, `headBase`.
// Does NOT: know the draft (model/draft.ts imports this file; model/headDraft.ts holds the rules that read the draft).
// Owner layer: renderer/features/first-start. Why: PB.1b; a lower module so the draft and its rules do not import each other.
// Covering test: test/pb1-first-start.test.ts.
import { presetZones, type HeadZones } from '../../../../core/forms/docHead';
import type { SigForm } from '../../../../core/model/documents';
import type { Settings } from '../../../../core/model/settings';

/** The papers ticked at the start: ΗΚΑΙ/ΗΚΑΛ, ΦΡΟΥΡΑ, Ημερήσια Διαταγή, Εξοδούχοι (mockup A5). */
export const HEAD_PAPERS: SigForm[] = ['hkai', 'froura', 'hd', 'outs'];

/** The name the own header gets in «Επικεφαλίδες εγγράφων» (a used name gets « (2)»). */
export const OWN_HEAD_NAME = 'Δική μου επικεφαλίδα';

/** «Όπως σήμερα» for these unit lines: where the own header starts. */
export const headBase = (x: Pick<Settings, 'unit'>): HeadZones => presetZones('today', { unit: x.unit });
