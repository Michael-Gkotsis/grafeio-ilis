// The words and rules of the card «Επίπεδο γραφείου» (Ρυθμίσεις › Μονάδα και έντυπα).
//
// Purpose: `LEVEL_CHOICES` (the three large choices), `belowLevel`
//   (the level of an office made under this one), `belowTitle`, `aboveText`, `needsName`.
// Does NOT: call the api or draw anything (ui/sections/OfficeLevelCard.tsx does).
// Owner layer: renderer/pages/settings. Why: the rules are testable without a render. This is NOT the «Λειτουργία»
//   (Μονάδα / Κέντρο εκπαίδευσης) of `settings.mode`; that setting stays as it is.
// Covering test: test/levels-screens.test.ts.
import {
  belowTier,
  belowTiers,
  levelRefusal,
  tierChoices,
  tierHelp,
  tierOf,
  tierRefusal,
  tierRow,
  type OrgFile,
  type OrgLevel,
  type Tier,
} from '../../../../core/org';

export { levelRefusal, tierRefusal };

/** The six tiles of the card, from the lowest tier (L5.2). The three old levels are 30, 40 and 50. */
export const TIER_CHOICES = tierChoices();

/** The three choices: the level, its title and one line of help. */
export const LEVEL_CHOICES: { level: OrgLevel; title: string; help: string }[] = ([30, 40, 50] as const).map((t) => ({
  level: tierRow(t).level,
  title: tierRow(t).title,
  help: tierHelp(t),
}));

/** The level one step below, or null for a company (nothing below it). */
export const belowLevel = (level: OrgLevel): OrgLevel | null =>
  level === 'brigade' ? 'unit' : level === 'unit' ? 'company' : null;

/** «Κάτω από εσένα (2)». */
export const belowTitle = (org: OrgFile): string => 'Κάτω από εσένα (' + org.children.length + ')';

/** The line of the card «Πάνω από εσένα»: the name of the parent, or «Κανένα». */
export const aboveText = (org: OrgFile): string => org.parent?.name || (org.parent ? 'Γραφείο χωρίς όνομα' : 'Κανένα');

/** What the dialog «Φτιάξε πρόσκληση…» says about the level of the new office. */
export const inviteHelp = (level: OrgLevel): string =>
  'Θα είναι ' + tierRow(belowLevel(level) ?? 'company').title + ', κάτω από εσένα.';

/** The tiers a new office below this one may have, the next one down first (empty for a Φυλάκιο). */
export const inviteTiers = (org: OrgFile): Tier[] => belowTiers(tierOf(org.self));

/** The tier the invitation starts on: the next one down, or null when nothing can be below. */
export const defaultInviteTier = (org: OrgFile): Tier | null => belowTier(tierOf(org.self));

/** An example name for the new office, by its tier (the old «π.χ. 2ος Λόχος» stays for a company). */
const EXAMPLE: Record<Tier, string> = {
  10: 'π.χ. 2ο Φυλάκιο',
  20: 'π.χ. 2η Διμοιρία',
  30: 'π.χ. 2ος Λόχος',
  40: 'π.χ. 2η Μονάδα',
  50: 'π.χ. 2η Ταξιαρχία',
  60: 'π.χ. 2η Μεραρχία',
};
export const invitePlaceholder = (tier: Tier): string => EXAMPLE[tier];

/** What the dialog says about the tier of the new office: «Θα είναι Διμοιρία / Ουλαμός, κάτω από εσένα.» */
export const inviteTierHelp = (tier: Tier): string => 'Θα είναι ' + tierRow(tier).title + ', κάτω από εσένα.';

/**
 * Whether the card shows the field «Όνομα του γραφείου σου»: any office that is not a plain company (tier 30), or an
 * office that has an office above or below. A company that never joined sees nothing new (@decision Michael 10/12).
 */
export const needsName = (org: OrgFile): boolean =>
  tierOf(org.self) !== 30 || !!org.parent || org.children.length > 0;

/** The days of «Υπενθύμιση ανταλλαγής μετά από»: a whole number 1 to 30, else null. */
export const remindOf = (text: string): number | null => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= 30 ? n : null;
};
