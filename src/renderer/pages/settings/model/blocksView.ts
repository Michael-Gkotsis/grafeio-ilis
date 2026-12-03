// Pure rules of the «Υπηρεσίες» card: the form being shown, the texts of each service row and its tooltips.
// Purpose: `blocksView` helpers for `useBlocks`, `BlocksCard` and their test.
// Does NOT: render anything, touch React or call `run` (model/useBlocks.ts and the card do).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4) so the rules are
//   testable without a render.
// @decision Michael 20/10: a service is active or not; Michael 22/10: services per form (ΣΒΕΝ, ΣΠΕΝ, own forms from a
//   list); Κ-Υ1: armed or unarmed.
// Covering test: test/settings-blocks-view.test.ts.
import { addDays, dmy, type ISODate } from '../../../../shared/dates';
import { blockShape, phaseList, type BlockDef, type Phase, type Settings } from '../../../../shared/domain';

/** The form the card shows: the picked one, or the first when the picked one was deleted. */
export function currentPhase(settings: Settings, pick: Phase) {
  const phases = phaseList(settings);
  return phases.find((x) => x.id === pick) || phases[0];
}

/** The posts the row counts (the hidden ones are not shown). */
export const shownPosts = (b: BlockDef): BlockDef['posts'] => b.posts.filter((x) => !x.hidden);

/** «θέση» or «θέσεις» for the count. */
export const postsWord = (n: number): string => (n === 1 ? 'θέση' : 'θέσεις');

/** « (3 νούμερα × 2)» for a post with several numbers, else nothing. */
export const shapeText = (b: BlockDef): string =>
  blockShape(b).per > 1 ? ' (' + blockShape(b).nums + ' νούμερα × ' + blockShape(b).per + ')' : '';

/** «ανενεργή», «ένοπλη» or «άοπλη». */
export const stateWord = (b: BlockDef): string =>
  b.hidden ? 'ανενεργή' : b.armed ? 'ένοπλη' : strictWord(b) ? 'αυστηρά άοπλη' : 'άοπλη';
/** «Αυστηρά άοπλη» (main #527) counts only in an unarmed duty of soldiers. */
export const strictWord = (b: BlockDef): boolean => b.only === 'unarmed' && !b.armed && b.who !== 'cadre';

/** The codes of the shown posts; «?» for a post without one. */
export const codesText = (ps: BlockDef['posts']): string => ps.map((x) => x.code || '?').join(', ');

/** Whether the service is a Λ/Υ or Δ/Υ block, which is always active (the ΗΚΑΙ needs them). */
export const isLy = (b: BlockDef): boolean => b.kind === 'ly';

/** The tooltip of the «Ενεργή» checkbox. */
export const activeTip = (b: BlockDef): string =>
  isLy(b)
    ? 'Ο Λ/Υ και ο Δ/Υ μένουν πάντα ενεργοί (χρειάζονται στην ΗΚΑΙ)'
    : b.hidden
      ? 'Ανενεργή: δεν μπαίνει στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο. Οι υπηρεσίες που έγιναν ' +
        'μένουν στον έλεγχο υπηρεσιών. Τσέκαρε για να ξαναμπεί.'
      : 'Ξετσέκαρε για να μη μπαίνει πια στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο, χωρίς να σβηστεί. ' +
        'Οι υπηρεσίες που έγιναν μένουν στον έλεγχο υπηρεσιών.';

/** The tooltip of the «Ένοπλη» checkbox (none for a Λ/Υ block). */
export const armedTip = (b: BlockDef): string | undefined =>
  isLy(b) ? undefined : 'Σε ένοπλη θέση δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ, ούτε οι άοπλοι (Σ.Ι.)';

/** The tooltip of the weapon select. */
export const WEAPON_TIP =
  'Δικό του: κάθε άτομο βγάζει το δικό του όπλο στο νούμερό του. Της θέσης: βγαίνει το όπλο του 1ου νούμερου και ' +
  'περνά από χέρι σε χέρι στις αλλαγές· τα όπλα των άλλων μένουν ΕΝΤΟΣ.';

/** A deleted service of the form (or the Λ/Υ or Δ/Υ alone) for the «Διαγραμμένες» line: `day` = when it was deleted. */
export interface GoneRow {
  id: string;
  k?: 'ly' | 'dy';
  name: string;
  day: string;
}

/**
 * The deleted services of a form, in their order; a Λ/Υ-Δ/Υ block gives one row per deleted post.
 * @decision Michael 1/12: delete every service, Λ/Υ and Δ/Υ one by one; «Επαναφορά» brings it back.
 */
export const goneRows = (list: BlockDef[]): GoneRow[] =>
  list.flatMap((b): GoneRow[] =>
    b.kind === 'ly'
      ? b.posts.filter((x) => x.gone).map((x) => ({ id: b.id, k: x.k as 'ly' | 'dy', name: x.label, day: x.gone! }))
      : b.gone
        ? [{ id: b.id, name: b.name, day: b.gone }]
        : [],
  );

/** The Λ/Υ and Δ/Υ posts that are not deleted, each with its block: one row each in the card. */
export const lyPosts = (list: BlockDef[]): { b: BlockDef; x: BlockDef['posts'][number] }[] =>
  list.filter((b) => b.kind === 'ly').flatMap((b) => b.posts.filter((x) => !x.gone).map((x) => ({ b, x })));

/** The services that get a normal row: not deleted, not the Λ/Υ-Δ/Υ block. */
export const blockRows = (list: BlockDef[]): BlockDef[] => list.filter((b) => !b.gone && b.kind !== 'ly');

/** The tooltip of the «Ενεργός» checkbox of a Λ/Υ or Δ/Υ. */
export const lyActiveTip = (off: boolean): string =>
  off
    ? 'Ανενεργός: δεν γράφεται στην ΗΚΑΙ (πίσω όψη), στη ΦΡΟΥΡΑ και δεν μπαίνει μόνιμο άτομο. Οι υπηρεσίες που ' +
      'έγιναν μένουν στον έλεγχο. Τσέκαρε για να ξαναμπεί.'
    : 'Ξετσέκαρε για να μη γράφεται στην ΗΚΑΙ και στη ΦΡΟΥΡΑ, χωρίς να σβηστεί.';

/** The text of the delete dialog (Michael 1/12). */
export const DEL_TEXT =
  'Φεύγει από τις λίστες, τις θέσεις, την αυτόματη συμπλήρωση, το έντυπο και τις επιλογές. Οι υπηρεσίες που έγιναν ' +
  'μένουν στον Έλεγχο με τον κωδικό τους. Όσες έχουν μπει για αύριο και μετά βγαίνουν. Μπορείς να την επαναφέρεις ' +
  'από τη γραμμή «Διαγραμμένες».';

/** Why «Κρύψε» is grey for ΣΒΕΝ/ΣΠΕΝ ('' = it works): not the form in force, and one form must stay. */
export const hideWhy = (settings: Settings, phase: Phase): string =>
  phase === (settings.phase || 'sven')
    ? 'Ισχύει τώρα: διάλεξε πρώτα άλλο έντυπο στις Θέσεις'
    : phaseList(settings).length < 2
      ? 'Πρέπει να μείνει τουλάχιστον ένα έντυπο'
      : '';

/** « · ισχύει από 01/01/2027 έως 31/01/2027» for a duty with «Πότε ισχύει» (main #433), else nothing. */
export const datesText = (b: BlockDef): string =>
  b.from || b.to
    ? ' · ισχύει ' + (b.from ? 'από ' + dmy(b.from) : '') + (b.from && b.to ? ' ' : '') + (b.to ? 'έως ' + dmy(b.to) : '')
    : '';

/** The tooltip of «Νέα έκδοση από…». */
export const VERSION_TIP =
  'Αντίγραφο της υπηρεσίας με άλλες ρυθμίσεις από μια μέρα και μετά· η παλιά τελειώνει την προηγούμενη μέρα';

/** The first day «Νέα έκδοση από…» offers: tomorrow, or the day after the duty's «Από» when that is later. */
export const versionStart = (b: BlockDef, today: ISODate): ISODate => {
  const min = addDays(today, 1);
  return b.from && b.from >= min ? addDays(b.from, 1) : min;
};

/** Why «Δημιουργία» of a new version is off ('' = it is on): no day, not after today, out of the duty's days. */
export function versionWhy(b: BlockDef, d: string, today: ISODate): string {
  const min = addDays(today, 1);
  if (!d) return 'Λείπει: Μέρα';
  if (d < min) return 'Από αύριο και μετά';
  if (b.from && d <= b.from) return 'Μετά την πρώτη μέρα της υπηρεσίας (' + dmy(b.from) + ')';
  if (b.to && d > b.to) return 'Μέχρι την τελευταία μέρα της υπηρεσίας (' + dmy(b.to) + ')';
  return '';
}
