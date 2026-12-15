// The office levels step 2 shows: only the ones the app has today.
//
// Purpose: `LEVELS` (title and one line of help for company, unit, brigade; the same words as the card «Επίπεδο γραφείου»).
// Does NOT: write the level (model/useFirstStart.ts does, through `orgSet`) or add «Φυλάκιο» / «Διμοιρία» (no such level exists).
// Owner layer: renderer/features/first-start. Why: PB.1a; a feature must not import a page, so the three words live here.
// Covering test: test/pb1-first-start.test.ts.
import type { OrgLevel } from '../../../../core/org';

/** The levels, from the lowest. */
export const LEVELS: { level: OrgLevel; title: string; help: string }[] = [
  { level: 'company', title: 'Λόχος / Ίλη', help: 'Όπως σήμερα' },
  { level: 'unit', title: 'Μονάδα', help: 'Έχει λόχους / ίλες από κάτω' },
  { level: 'brigade', title: 'Ταξιαρχία', help: 'Έχει μονάδες από κάτω' },
];
