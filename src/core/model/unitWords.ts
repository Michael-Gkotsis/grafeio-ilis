// Greek word map for the switch of the unit kind: officer titles and the unit words of one text.
//
// Purpose: `kindText(text, to)` = `unitText` (ΙΛΗΣ ↔ ΛΟΧΟΥ, ΕΠΧΙΑ ↔ ΤΑΓΜΑ, ΗΚΑΙ ↔ ΗΚΑΛ, ordinals) plus the officer titles
//   that follow the unit (ΙΛΑΡΧΟΣ ↔ ΛΟΧΑΓΟΣ, ΥΠΙΛΑΡΧΟΥ ↔ ΥΠΟΛΟΧΑΓΟΥ …) with the right case and number.
// Does NOT: touch `unitText` / `formText` (they feed the papers of every Λόχος today and must stay as they are), read
//   the state, or guess abbreviations («ΙΛΧΟΣ», «ΥΠΛΓΟΣ» stay as they are).
// Owner layer: core/model (pure: no fs, no Electron, no React).
// Why: P-208 / P-217 (PR 2.24): the sergeant changed the unit kind and the titles of the signatures kept «ΙΛΗΣ».
// Covering test: test/pr224-unit-kind.test.ts.
import { unitText, type UnitKind } from './unit';

// [ίλη form, λόχος form]. Whole words only, in the case written (capitals have no accents, title case has them).
const TITLES: [string, string][] = [
  ['ΕΠΙΛΑΡΧΟΣ', 'ΤΑΓΜΑΤΑΡΧΗΣ'],
  ['ΕΠΙΛΑΡΧΟΥ', 'ΤΑΓΜΑΤΑΡΧΗ'],
  ['ΕΠΙΛΑΡΧΟΙ', 'ΤΑΓΜΑΤΑΡΧΕΣ'],
  ['ΑΝΘΥΠΙΛΑΡΧΟΣ', 'ΑΝΘΥΠΟΛΟΧΑΓΟΣ'],
  ['ΑΝΘΥΠΙΛΑΡΧΟΥ', 'ΑΝΘΥΠΟΛΟΧΑΓΟΥ'],
  ['ΑΝΘΥΠΙΛΑΡΧΟΙ', 'ΑΝΘΥΠΟΛΟΧΑΓΟΙ'],
  ['ΥΠΙΛΑΡΧΟΣ', 'ΥΠΟΛΟΧΑΓΟΣ'],
  ['ΥΠΙΛΑΡΧΟΥ', 'ΥΠΟΛΟΧΑΓΟΥ'],
  ['ΥΠΙΛΑΡΧΟΙ', 'ΥΠΟΛΟΧΑΓΟΙ'],
  ['ΙΛΑΡΧΟΣ', 'ΛΟΧΑΓΟΣ'],
  ['ΙΛΑΡΧΟΥ', 'ΛΟΧΑΓΟΥ'],
  ['ΙΛΑΡΧΟΙ', 'ΛΟΧΑΓΟΙ'],
  ['Επίλαρχος', 'Ταγματάρχης'],
  ['Επίλαρχου', 'Ταγματάρχη'],
  ['Επίλαρχοι', 'Ταγματάρχες'],
  ['Ανθυπίλαρχος', 'Ανθυπολοχαγός'],
  ['Ανθυπίλαρχου', 'Ανθυπολοχαγού'],
  ['Ανθυπίλαρχοι', 'Ανθυπολοχαγοί'],
  ['Υπίλαρχος', 'Υπολοχαγός'],
  ['Υπίλαρχου', 'Υπολοχαγού'],
  ['Υπίλαρχοι', 'Υπολοχαγοί'],
  ['Ίλαρχος', 'Λοχαγός'],
  ['Ίλαρχου', 'Λοχαγού'],
  ['Ίλαρχοι', 'Λοχαγοί'],
];
// A πυροβολαρχία has army ranks like a λόχος (PB.2b), so only two title sets exist: 'ili' and the army one.
type TitleSet = 'ili' | 'army';
const INDEX: Record<TitleSet, Map<string, string>> = {
  army: new Map(TITLES),
  ili: new Map(TITLES.map(([a, b]): [string, string] => [b, a])),
};
const reOf = (words: string[]) =>
  new RegExp('(?<![\\p{L}\\d])(' + [...words].sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}\\d])', 'gu');
const RE: Record<TitleSet, RegExp> = {
  army: reOf(TITLES.map((w) => w[0])),
  ili: reOf(TITLES.map((w) => w[1])),
};

/**
 * A text with the unit words and the officer titles of the kind `to`. Whole words only; a word not in the map stays.
 * @param text - any text (a title of a signature, a header line, a role)
 * @param to - the unit kind the text must follow
 * @returns the new text; the same text when nothing changes (so the caller can compare with `===`)
 * @param from - the kind the text is in, when known (see `unitText`); with it, a switch between λόχος and
 *   πυροβολαρχία keeps the titles (both have army ranks) and only the unit words change
 * @example kindText('Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ', 'lochos') → 'Ο ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ'; kindText('Υπίλαρχοι', 'lochos') → 'Υπολοχαγοί'
 * @example kindText('Ο ΛΟΧΑΓΟΣ ΛΟΧΟΥ', 'pyr', 'lochos') → 'Ο ΛΟΧΑΓΟΣ ΠΥΡΟΒΟΛΑΡΧΙΑΣ'
 */
export function kindText(text: string, to: UnitKind, from?: UnitKind): string {
  if (!text) return text;
  const set: TitleSet = to === 'ili' ? 'ili' : 'army';
  // army ↔ army: the titles are already right (an ίλη title in such a text is not ours to change)
  const same = from !== undefined && from !== 'ili' && to !== 'ili';
  const titles = same ? text : text.replace(RE[set], (w) => INDEX[set].get(w) ?? w);
  return unitText(titles, to, from);
}
