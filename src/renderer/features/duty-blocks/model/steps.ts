// Pure rules of «Νέα υπηρεσία» in 4 steps (UX v2 step 4, plan mockups 37–39): the steps, when «Επόμενο ›» opens, the
//   review sentence and the copy from a service that exists.
// Purpose: `NEW_STEPS`, `stepWhy`, `reviewText`, `copyFrom` for `ui/BlockSteps.tsx` and its test.
// Does NOT: render anything, hold state or save (the dialog runs `blockCommand`).
// Owner layer: renderer/features/duty-blocks. Why: rule R13 (steps with a review for a rare job with a high cost).
// Covering test: test/ux-new-service-steps.test.ts.
import type { BlockDef } from '../../../../shared/domain';
import type { UserLists } from '../../../../shared/ranks';
import type { Glance } from './glance';
import { initialForm, type BlockF } from './view';

/** The four steps: key and title. */
export const NEW_STEPS = [
  ['name', 'Όνομα και θέσεις'],
  ['hours', 'Ώρες'],
  ['arms', 'Όπλο'],
  ['review', 'Έλεγχος'],
] as const;

/** One key of `NEW_STEPS`. */
export type StepKey = (typeof NEW_STEPS)[number][0];

/**
 * Why «Επόμενο ›» is closed on a step (`''` = open). Only the first step has a must: a name, and the group of the cadre.
 */
export function stepWhy(step: StepKey, f: BlockF): string {
  if (step !== 'name') return '';
  if (!f.name.trim()) return 'Λείπει: Όνομα';
  if (f.who === 'cadre' && !f.cadreGroup) return 'Λείπει: Ομάδα στελεχών';
  return '';
}

/** The form after «Όπως μια υπηρεσία που έχω ήδη»: the hours and the weapon of `from`; name, seats and who stay. */
export function copyFrom(f: BlockF, from: BlockDef, lists?: UserLists): BlockF {
  const o = initialForm(from, lists);
  const hrs = o.hrs.find(Boolean) ?? '';
  return { ...f, mode: o.mode, sh: o.sh, hrs: [hrs], armed: o.armed, only: o.only, weapon: o.weapon, hkCol: o.hkCol };
}

/** The last step as one sentence: what the service is, and where the person will see it. */
export function reviewText(f: BlockF, g: Glance, phaseLabel: string): string {
  const name = f.name.trim() || 'Η νέα υπηρεσία';
  return (
    `«${name}»: ${g.seats} · ${g.arms.toLowerCase()} · ${g.hours} · ${g.col}. ` +
    `Θα τη βρεις στις Θέσεις (${f.active ? 'ενεργή' : 'κλειστή: ανοίγει από τις Ρυθμίσεις'}), στον Έλεγχο υπηρεσιών ` +
    `με δική της στήλη και στο Excel της ΦΡΟΥΡΑΣ ${phaseLabel}, σε δικό της πίνακα.`
  );
}
