// Pure rules of «Νέα υπηρεσία» in 4 steps (5 with «Στο χαρτί», PC.4a) (UX v2 step 4, plan mockups 37–39): the steps, when «Επόμενο ›» opens, the
//   review sentence and the copy from a service that exists.
// Purpose: `NEW_STEPS`, `stepWhy`, `reviewText`, `copyFrom` for `ui/BlockSteps.tsx` and its test.
// Does NOT: render anything, hold state or save (the dialog runs `blockCommand`).
// Owner layer: renderer/features/duty-blocks. Why: rule R13 (steps with a review for a rare job with a high cost).
// Covering test: test/ux-new-service-steps.test.ts.
import type { ISODate } from '../../../../shared/dates';
import type { BlockDef } from '../../../../shared/domain';
import type { UserLists } from '../../../../shared/ranks';
import type { Glance } from './glance';
import { fromWords, initialForm, type BlockF } from './view';

/** The four steps: key and title. */
export const NEW_STEPS = [
  ['name', 'Όνομα και θέσεις'],
  ['hours', 'Ώρες'],
  ['arms', 'Όπλο'],
  ['review', 'Έλεγχος'],
] as const;

/** The five steps of «Νέα υπηρεσία» with the optional «Στο χαρτί» before the review (PC.4a); the wizard keeps `NEW_STEPS`. */
export const PLACED_STEPS = [
  ['name', 'Όνομα και θέσεις'],
  ['hours', 'Ώρες'],
  ['arms', 'Όπλο'],
  ['place', 'Στο χαρτί'],
  ['review', 'Έλεγχος'],
] as const;

/** One key of `NEW_STEPS` or `PLACED_STEPS`. */
export type StepKey = (typeof PLACED_STEPS)[number][0];

/** The steps a dialog shows: `placed` adds «Στο χαρτί». */
export const stepsOf = (placed: boolean): readonly (readonly [StepKey, string])[] => (placed ? PLACED_STEPS : NEW_STEPS);

/** The name of the part that says armed or unarmed; with «Οπλισμός» closed it does not say «όπλο». */
export const armsTitle = (weapons: boolean): string => (weapons ? 'Όπλο' : 'Ένοπλη ή άοπλη');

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
  return {
    ...f,
    mode: o.mode,
    sh: o.sh,
    hrs: [hrs],
    armed: o.armed,
    only: o.only,
    loose: o.loose,
    need: o.need,
    needLoose: o.needLoose,
    weapon: o.weapon,
    hkCol: o.hkCol,
  };
}

/** The last step as one sentence: what the service is, and where the person will see it. */
export function reviewText(f: BlockF, g: Glance, phaseLabel: string, from?: ISODate | ''): string {
  const name = f.name.trim() || 'Η νέα υπηρεσία';
  return (
    `«${name}»: ${g.seats} · ${g.arms.toLowerCase()}${g.need ? ' · ζητά ' + g.need : ''} · ${g.hours}${g.col ? ' · ' + g.col : ''}. ` +
    `Θα τη βρεις στις Θέσεις (${f.active ? 'ενεργή' : 'κλειστή: ανοίγει από τις Ρυθμίσεις'}), στον Έλεγχο υπηρεσιών ` +
    `με δική της στήλη και στο Excel της ΦΡΟΥΡΑΣ ${phaseLabel}, σε δικό της πίνακα.` +
    (from ? ` Ισχύει ${fromWords(from)}: οι μέρες πριν δεν αλλάζουν.` : '')
  );
}

/** «Από πότε;» of a new service: tomorrow (default), another day, or today (the paper of today changes). */
export type WhenPick = { mode: 'tomorrow' | 'other' | 'today'; day: string };

/** The answer a new service starts with (Michael, plan sim-fixes-r3 2c, Q4): tomorrow, because today's paper is printed. */
export const FROM_DEFAULT: WhenPick = { mode: 'tomorrow', day: '' };

/** The first day of the service for an answer; `''` while «Από άλλη μέρα» has no day. */
export function fromDayOf(w: WhenPick, today: ISODate, tomorrow: ISODate): ISODate | '' {
  return (w.mode === 'today' ? today : w.mode === 'tomorrow' ? tomorrow : w.day) as ISODate | '';
}

/** Why the answer is not complete (`''` = complete). */
export const fromWhy = (w: WhenPick): string => (w.mode === 'other' && !w.day ? 'Λείπει: Ημέρα «Από»' : '');

export { fromWords };

/** The hours a «24ωρη από την ώρα αλλαγής» service stores: the duty change hour to the same hour («13:00-13:00»). */
export const h24Range = (start: string): string => start + '-' + start;

/** Is the form on «24ωρη από την ώρα αλλαγής» (P-015)? */
export const isH24 = (f: BlockF, start: string): boolean => f.mode === 'fixed' && (f.hrs[0] || '').trim() === h24Range(start);

/** The words of the choice: the real hour of the unit is in the label. */
export const h24Label = (start: string): string => '24ωρη από την ώρα αλλαγής (' + start + '–' + start + ')';

/** The help under the choice. */
export const h24Help = (start: string): string =>
  'Η υπηρεσία γράφεται ' + start + '–' + start + ' της επόμενης, όπως η μέρα υπηρεσίας. Την ώρα αλλαγής την αλλάζεις στους Κανόνες › Ώρες.';
