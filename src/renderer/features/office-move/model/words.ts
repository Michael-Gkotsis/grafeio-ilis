// The words of the dialog «Μετάθεση / Απόσπαση σε άλλο γραφείο» (L3.7). Pure.
//
// Purpose: the title, the button and the toast of `OfficeMoveDialog`.
// Does NOT: send anything (model/plan.ts). Owner layer: renderer/features/office-move. Covering test: test/levels-office-move-ui.test.ts.
import type { MoveKind } from './plan';

/** The text of the button on the card of the soldier. */
export const MOVE_BUTTON = 'Μετάθεση / Απόσπαση σε άλλο γραφείο…';

/** The title: «Μετάθεση από «1ος Λόχος»: ΣΤΡ ΠΑΠΑΣ Γ.». */
export const moveTitle = (from: string, who: string): string => 'Μετάθεση ή απόσπαση από «' + from + '»: ' + who;

/** The sentence under the title. */
export const MOVE_INTRO =
  'Δεν αλλάζει τώρα. Η μονάδα στέλνει δύο εντολές, μία σε κάθε γραφείο, και κάθε γραφείο την κάνει όταν πάρει την απάντηση με το επόμενο πακέτο.';

/** The words of the two kinds. */
export const KIND_WORDS: Record<MoveKind, string> = { transfer: 'Μετάθεση', second: 'Απόσπαση' };

/** The toast: both texts of main. */
export const moveToast = (texts: readonly string[]): string => texts.join(' · ');
