// The office levels step 2 shows: only the ones the app has today.
//
// Purpose: `LEVELS` (the three old levels) and `TIER_LEVELS` (the six tiers with the same words as the card «Επίπεδο γραφείου»).
// Does NOT: write the level (model/useWizard.ts does, through `orgSet`).
// Owner layer: renderer/features/first-start. Why: PB.1a; a feature must not import a page, so the three words live here.
// Covering test: test/pb1-first-start.test.ts.
import { tierChoices, tierHelp, tierRow, type OrgLevel } from '../../../../core/org';

/** The levels, from the lowest. */
export const LEVELS: { level: OrgLevel; title: string; help: string }[] = ([30, 40, 50] as const).map((t) => ({
  level: tierRow(t).level,
  title: tierRow(t).title,
  help: tierHelp(t),
}));

/** The six tiers from the lowest (L5.2): the tiles of step 2. The three above are 30, 40 and 50 of them. */
export const TIER_LEVELS = tierChoices();
