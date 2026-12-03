// What the screen «Αντιστοίχιση…» of the roster of another unit shows for each state, and the steps of the screen.
//
// Purpose: `Step` (the four steps), `TONE` (the badge of each state of a column, a word or a rank), `BookIn` (the file
//   main read: its path, its name and its sheets).
// Does NOT: hold a choice (useRosterEdits does) or read a file.
// Owner layer: renderer/features/roster-map (pure: no React).
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts); the badges, the tabs and the trial share them.
// Covering test: test/roster-unit.test.ts.
import type { RawSheet } from '../../../../core/excel-in/roster';

/** The steps of the screen. */
export type Step = 'sheets' | 'cols' | 'words' | 'try';
/** A badge: the tone of `Badge` and its label. */
export interface BadgeSpec {
  tone: string;
  label: string;
}
/** The badge of each state of a column or a word. */
export const TONE: Record<string, BadgeSpec> = {
  sure: { tone: 'ok', label: 'Σίγουρο' },
  suggest: { tone: 'warn', label: 'Πρόταση' },
  unknown: { tone: 'bad', label: 'Δεν το ξέρω' },
  mine: { tone: 'info', label: 'Το όρισες εσύ' },
  ignored: { tone: 'outline', label: 'Το αφήνω' },
};
/** The file read by main: its path, its name and its sheets. */
export interface BookIn {
  file: string;
  name: string;
  sheets: RawSheet[];
}
