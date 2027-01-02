// Pure rules of «Ρυθμίσεις › Επικεφαλίδες εγγράφων»: the order of the forms, the texts and the number rules.
// Purpose: `HEAD_FORMS` (rows of «Πού μπαίνει»), `HEAD_AL` (alignment choices), `cm`, `roundHeight`, `dropIndex`,
//   `usedBy` (where a header is used) and `itemTitle`.
// Does NOT: render anything or save (ui/heads/* and model/useHead*.ts do).
// Owner layer: renderer/entities/doc-head. Why: ported from main (screens/docHeads.ts, 13/11) as testable functions.
// @decision Michael 13/11: document headers with pictures; «Όπως σήμερα» never changes.
// Covering test: test/settings-heads-view.test.ts.
import { HEAD_MAX, IMG_H, type HeadAl, type HeadItem } from '../../../../core/forms/docHead';
import { SIG_FORMS, sigLabel, type SigForm } from '../../../../core/forms/sigs';
import { HK } from '../../../../shared/unit';

export { HEAD_MAX };

/** The name of a form as the table shows it («η ΗΚΑΙ» in a unit that has a ΗΚΑΛ…). */
export const formLabel = (f: SigForm) => sigLabel(f, HK());

// the official forms first (they do not change), then the rest
const ORDER: SigForm[] = [
  'hkai',
  'froura',
  'outs',
  'hd',
  'roster',
  'cadre',
  'weapons',
  'cadreLeave',
  'cadrePlan',
  'cadreDuty',
  'dutyTotals',
  'monthCal',
  'unitSum',
  'personCard',
  'roomPlans',
  'weaponPlans',
  'campPlan',
  'assets',
  'vehicles',
  'check',
  'imer',
  'reports',
];

/** Every form that has a header, in the order of the «Πού μπαίνει» table. */
export const HEAD_FORMS: SigForm[] = [
  ...ORDER.filter((f) => SIG_FORMS.includes(f)),
  ...SIG_FORMS.filter((f) => !ORDER.includes(f)),
];

/** The alignment choices of a line or a picture. */
export const HEAD_AL: { value: HeadAl; label: string }[] = [
  { value: 'l', label: 'Αρ.' },
  { value: 'c', label: 'Μέση' },
  { value: 'r', label: 'Δεξ.' },
];

/** 2.5 → «2,5 εκ.» */
export const cm = (n: number) => String(n).replace('.', ',') + ' εκ.';

/** A picture height in cm: inside the limits, one decimal; a number that is not valid gives the default. */
export const roundHeight = (n: number) =>
  Math.round(Math.min(IMG_H.max, Math.max(IMG_H.min, Number.isFinite(n) ? n : IMG_H.def)) * 10) / 10;

/**
 * Where a dragged piece falls: before the first piece whose middle is below the pointer, else at the end.
 * @param middles - the vertical middle of each piece of the box
 * @param y - the pointer position
 */
export const dropIndex = (middles: number[], y: number): number => {
  const i = middles.findIndex((m) => y < m);
  return i < 0 ? middles.length : i;
};

/** The title of the side panel for the selected piece. */
export function itemTitle(item: HeadItem | undefined): string {
  if (!item) return 'Επιλεγμένο: τίποτα';
  const what =
    item.k === 'text'
      ? 'Γραμμή κειμένου'
      : item.k === 'img'
        ? 'Εικόνα'
        : item.k === 'date'
          ? 'Τόπος και ημερομηνία'
          : 'Κενή γραμμή';
  return 'Επιλεγμένο: ' + what;
}

/** The text under a header in the list: where it is used. `total` = how many documents the screen lists. */
export function usedBy(isToday: boolean, forms: SigForm[], reports: string[], total = HEAD_FORMS.length): string {
  const names = [...forms.map(formLabel), ...(reports.length ? ['Έντυπα: ' + reports.join(', ')] : [])].join(', ');
  if (isToday) {
    const all = forms.length === total && !reports.length;
    return 'η σημερινή, δεν αλλάζει' + (forms.length ? ' · ' + (all ? 'σε όλα τα έγγραφα' : names) : '');
  }
  return forms.length || reports.length ? names : 'σε κανένα έγγραφο ακόμα';
}
