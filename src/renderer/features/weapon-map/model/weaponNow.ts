// What the screen «Αντιστοίχιση…» of the weapons file of another unit shows for each state, and the steps of the screen.
//
// Purpose: `Step` (the four steps), `TONE` (the badge of each state), `BookIn` (the file main read: path, name, sheets),
//   `Grp` (an option of a list with its group).
// Does NOT: hold a choice (useWeaponEdits does) or read a file.
// Owner layer: renderer/features/weapon-map (pure: no React).
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts); the badges, the tabs and the trial share them.
// Covering test: test/weapon-unit.test.ts.
import type { RawSheet } from '../../../../core/excel-in/roster';

/** The steps of the screen. */
export type Step = 'sheets' | 'cols' | 'words' | 'try';
/** A badge: the tone of `Badge` and its label. */
export interface BadgeSpec {
  tone: string;
  label: string;
}
/** The badge of each state of a sheet, a column or a word. */
export const TONE: Record<string, BadgeSpec> = {
  sure: { tone: 'ok', label: 'Σίγουρο' },
  suggest: { tone: 'warn', label: 'Πρόταση' },
  unknown: { tone: 'bad', label: 'Δεν το ξέρω' },
  mine: { tone: 'info', label: 'Το όρισες εσύ' },
  ignored: { tone: 'outline', label: 'Το αφήνω' },
};
/** The file read by main: its path, its name and its sheets (with the formulas of each sheet). */
export interface BookIn {
  file: string;
  name: string;
  sheets: RawSheet[];
}
/** One option of a list of meanings, with the group it shows under. */
export interface Grp {
  group: string;
  value: string;
  label: string;
}
