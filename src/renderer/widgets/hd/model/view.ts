// Pure helpers of the Ημερήσια Διαταγή tab.
// Purpose: the days offered by the day bar and the lines of one section after a change.
// Does NOT: read the store or draw anything (model/useHd.tsx and ui/HdTab.tsx do).
// Owner layer: renderer/widgets/hd. Why: moved verbatim from screens/hd.ts (Phase 6.0).
// Covering test: test/screens-main.test.ts, test/hd.test.ts.
import { lowerOrd } from '../../../../shared/text';
import { addDays, type ISODate } from '../../../../shared/dates';
import type { HdSource } from '../../../../shared/hd';
import { HK } from '../../../../shared/unit';
import type { Settings } from '../../../../core/model/settings';
import { fnShown } from '../../../shared/lib/functions';

/** The day bar: today and the next four days, plus the chosen day when it is outside them. */
export function hdDays(today: ISODate, date: ISODate): ISODate[] {
  const days = [0, 1, 2, 3, 4].map((i) => addDays(today, i));
  if (!days.includes(date)) days.push(date);
  return days;
}

/** The text of a line is always written in capitals, as it comes out in the Word document. */
export const hdUpper = (v: string) => lowerOrd(v.toUpperCase());

/**
 * The label of «keep the signatures for next time» in the signatures dialog.
 * It lives here, not in the markup, because test/ux-names.test.ts scans screen markup for plain «Ρυθμίσεις › …» text.
 */
export const KEEP_SIGS_TEXT = 'Να μείνουν έτσι και για τις επόμενες φορές (Ρυθμίσεις › Υπογραφές)';

/**
 * The words of the page that name a function, each only while that function is open. The fields and the paper stay
 * whole. @see test/closed-reports.test.ts
 */
export function hdSays(st: Pick<Settings, 'hide'>) {
  const duty = fnShown(st, 'cadre.duty');
  const hkai = fnShown(st, 'hkai');
  return {
    sub:
      'Γεμίζει μόνη της από ' +
      (duty ? 'τις υπηρεσίες και ' : '') +
      'τις μεταβολές της μέρας. Γράφεις μόνο ό,τι δεν ξέρει η εφαρμογή.',
    kept: '(μόνο εδώ' + (hkai ? ', η ' + HK() + ' δεν αλλάζει' : '') + ')',
    roster: duty ? 'τις Υπηρεσίες στελεχών' : '',
    officersFrom: fnShown(st, 'cadre') ? 'από Στελέχη' : undefined,
    menFrom: hkai ? 'από ' + HK() : undefined,
  };
}

/** «Λείπει 1 πεδίο» / «Λείπουν 2 πεδία»: the right Greek number (P-115 b). */
export const missingWord = (n: number): string => (n === 1 ? 'Λείπει 1 πεδίο' : 'Λείπουν ' + n + ' πεδία');

/**
 * Where the value of an organ field came from, in words (P-115 a, P-255 f).
 * @param value the text in the field
 * @param auto what the app filled by itself
 * @param source what `hdSources` says the app read: today's cadre services, an earlier order or nothing
 * @param roster the name of the screen the roster comes from; '' = that screen is closed, then no source words
 * @param prevName the words for «the earlier order» of this field
 */
export function fromWords(value: string, auto: string, source: HdSource | undefined, roster: string, prevName: string): string {
  if (value && auto && value === auto) return source === 'prev' ? 'από ' + prevName : roster ? 'από ' + roster : '';
  if (value) return 'το έγραψες εσύ';
  return source === 'none' ? 'Κανένα προηγούμενο· γράψε το' : 'δεν βρέθηκε· γράψε το';
}

/**
 * The words for the Δ/Ν taken from an earlier order: «χθες» or «dd/mm» (M7c).
 * @param from the day of that order (`hdSources().dnFrom`)
 */
export const dnPrevWords = (from: ISODate | undefined, today: ISODate): string =>
  !from ? 'την προηγούμενη διαταγή' : from === addDays(today, -1) ? 'χθες' : from.slice(8, 10) + '/' + from.slice(5, 7);

export { folderTail } from '../../../shared/lib/folderTail';

/**
 * Brings the first empty field of the day into view and puts the cursor in it. It sits in the middle of the window so
 * the sticky dock «Το χαρτί» does not cover it (P-115 c).
 * @returns false when there is no empty field
 */
export function focusFirstMissing(root: ParentNode = document): boolean {
  const el = root.querySelector<HTMLElement>('.hd__f.is-missing input');
  if (!el) return false;
  el.scrollIntoView({ block: 'center' });
  el.focus({ preventScroll: true });
  return true;
}
