// Pure rules of the «Υπηρεσίες» card: the form being shown, the texts of each service row and its tooltips.
// Purpose: `blocksView` helpers for `useBlocks`, `BlocksCard` and their test.
// Does NOT: render anything, touch React or call `run` (model/useBlocks.ts and the card do).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4) so the rules are
//   testable without a render.
// @decision Michael 20/10: a service is active or not; Michael 22/10: services per form (ΣΒΕΝ, ΣΠΕΝ, own forms from a
//   list); Κ-Υ1: armed or unarmed.
// Covering test: test/settings-blocks-view.test.ts.
import { needText } from '../../../../../core/duty/needRule';
import type { OwnField } from '../../../../../core/model/ownField';
import { addDays, dmy, type ISODate } from '../../../../../shared/dates';
import { FULL_DAY } from '../../../../../core/model/shifts';
import { unarmedSeatsBadge, weaponBadge } from '../../../../../core/duty/mixWords';
import { blockShape, phaseList, type BlockDef, type Phase, type Settings } from '../../../../../shared/domain';

/** The form the card shows: the picked one, or the first when the picked one was deleted. */
export function currentPhase(settings: Settings, pick: Phase) {
  const phases = phaseList(settings);
  return phases.find((x) => x.id === pick) || phases[0];
}

/** The posts the row counts (the hidden ones are not shown; the first seat of a closed Λ/Υ or Δ/Υ still is). */
export const shownPosts = (b: BlockDef): BlockDef['posts'] =>
  b.posts.filter((x) => !x.hidden || (b.kind === 'ly' && x === b.posts[0]));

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

/** The tooltip of the «Ενεργή» checkbox. */
export const activeTip = (b: BlockDef): string =>
  b.hidden
    ? 'Ανενεργή: δεν μπαίνει στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο. Οι υπηρεσίες που έγιναν ' +
      'μένουν στον έλεγχο υπηρεσιών. Τσέκαρε για να ξαναμπεί.'
    : 'Ξετσέκαρε για να μη μπαίνει πια στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο, χωρίς να σβηστεί. ' +
      'Οι υπηρεσίες που έγιναν μένουν στον έλεγχο υπηρεσιών.';

/** The tooltip of the «Ένοπλη» checkbox. */
export const armedTip = (): string => 'Σε ένοπλη θέση δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ, ούτε οι άοπλοι (Σ.Ι.)';

/** The tooltip of the weapon select. */
export const WEAPON_TIP =
  'Δικό του: κάθε άτομο βγάζει το δικό του όπλο στο νούμερό του. Της θέσης: βγαίνει το όπλο του 1ου νούμερου και ' +
  'περνά από χέρι σε χέρι στις αλλαγές· τα όπλα των άλλων μένουν ΕΝΤΟΣ.';

/** A deleted service of the form for the «Διαγραμμένες» line: `day` = when it was deleted. */
export interface GoneRow {
  id: string;
  name: string;
  day: string;
}

/**
 * The deleted services of a form, in their order.
 * @decision Michael 1/12: delete every service, Λ/Υ and Δ/Υ one by one; «Επαναφορά» brings it back.
 */
export const goneRows = (list: BlockDef[]): GoneRow[] =>
  list.flatMap((b) => (b.gone ? [{ id: b.id, name: b.name, day: b.gone }] : []));

/** The services that get a row: not deleted. */
export const blockRows = (list: BlockDef[]): BlockDef[] => list.filter((b) => !b.gone);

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
    ? ' · ισχύει ' +
      (b.from ? 'από ' + dmy(b.from) : '') +
      (b.from && b.to ? ' ' : '') +
      (b.to ? 'έως ' + dmy(b.to) : '')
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

/** The hours of a service for its row: «βάρδιες», the fixed hours of its posts, or '' (all day). */
export const hoursText = (b: BlockDef): string =>
  b.shift || b.posts.some((x) => x.rot != null)
    ? 'βάρδιες'
    : [
        ...new Set(shownPosts(b).flatMap((x) => (x.hrs && x.hrs !== 'ημέρα' && x.hrs !== FULL_DAY ? [x.hrs] : []))),
      ].join(' · ');

/**
 * The grey line of a service row (main #531): posts and shape, hours, «Πότε ισχύει» and codes. The state, weapon,
 * «ίδια άτομα», own and cadre are badges (`rowBadges`).
 */
export function rowLine(b: BlockDef): string {
  const ps = shownPosts(b);
  const h = hoursText(b);
  return (
    ps.length +
    ' ' +
    postsWord(ps.length) +
    shapeText(b) +
    (h ? ' · ' + (h === 'βάρδιες' ? h : 'ώρες ' + h) : '') +
    datesText(b) +
    ' · κωδικοί ' +
    codesText(ps)
  );
}

/** One badge of a service row: its text and tone (shared `Badge`). */
export interface RowBadge {
  text: string;
  tone: 'ok' | 'info' | 'warn' | 'outline';
  /** The long sentence of a PD.1 word («χαλαρά», «αυστηρά»); missing for the badges that always existed. */
  tip?: string;
}

/**
 * The badges of a service row, in order: inactive, weapon («Ένοπλη», «Αυστηρά άοπλη», «Άοπλη»), weapon of the post,
 * unarmed seats, what it asks of the own fields, «ίδια άτομα», own, cadre only.
 * @decision Michael 3/12 (main #531): one line per service; «Ένοπλη» and «Όπλο» change only in the window.
 */
export function rowBadges(b: BlockDef, weapons = true, ownFields?: OwnField[]): RowBadge[] {
  const unarmed = shownPosts(b).filter((x) => x.unarmed).length;
  const out: RowBadge[] = [];
  if (b.hidden) out.push({ text: 'ανενεργή', tone: 'warn' });
  out.push(weaponBadge(b));
  if (weapons && b.armed && b.armWeapon === 'post') out.push({ text: 'όπλο της θέσης', tone: 'outline' });
  if (b.armed && unarmed > 0)
    out.push({ ...unarmedSeatsBadge(b, unarmed), tone: 'outline' });
  if (b.need?.list.length) out.push({ text: needText({ ownFields }, b.need), tone: 'info' });
  if (b.stay)
    out.push({
      text: 'ίδια άτομα ' + b.stay.days + ' μέρες' + (b.stay.at ? ' · αλλαγή ' + b.stay.at : ''),
      tone: 'outline',
    });
  if (b.custom) out.push({ text: 'δική σου', tone: 'outline' });
  if (b.who === 'cadre') out.push({ text: 'μόνο στελέχη', tone: 'outline' });
  return out;
}

/**
 * «Πιο πάνω» / «Πιο κάτω» (main #531): the `move` of `editBlock` to the previous / next shown service of the form.
 * The deleted services keep their place; 0 = it cannot move that way.
 */
export function moveOf(all: BlockDef[], id: string, dir: -1 | 1): number {
  const i = all.findIndex((x) => x.id === id);
  for (let j = i + dir; j >= 0 && j < all.length; j += dir) {
    if (!all[j].gone) return j - i;
  }
  return 0;
}

/** The tooltip of a form tab (main #531). */
export const phaseTip = (x: { id: Phase; base: 'sven' | 'spen'; custom: boolean }): string =>
  x.custom
    ? 'Δικό σου σετ υπηρεσιών, βγαίνει στο Excel με το έντυπο της ' + (x.base === 'sven' ? 'ΣΒΕΝ' : 'ΣΠΕΝ')
    : x.id === 'sven'
      ? '2 πίνακες θαλαμοφυλάκων και μαγειρεία'
      : 'Θαλαμοφύλακες, οπλοφύλακες, σκοποί, ΤΑΕ, μαγειρεία';
