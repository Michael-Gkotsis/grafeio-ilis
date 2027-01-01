// The six tiers of an office (Φυλάκιο … Μεραρχία) and every Greek word that names one.
//
// Purpose: `TIERS` (one row per tier with all the forms the screens need), `tierOf`, `levelOfTier`, `tierRow`, `belowTier`,
//   `sameTier` and the small word helpers (`articleOf`, `sumPaperWord`…).
// Does NOT: read or write files, choose the tier of an office (the card of L5.2 does) or touch a stored `level`.
// Owner layer: core/org (pure, no imports but types).
// Why: Phase 5 adds levels. Before it, each screen had its own «company ? … : unit ? … : brigade» line; now every word
//   that names the level of the own office, the parent or the children comes from this table.
// Covering test: test/levels-tiers.test.ts.
import type { Office, OrgLevel } from './types';

/** The tier numbers: 10 Φυλάκιο, 20 Διμοιρία / Ουλαμός, 30 Λόχος / Ίλη, 40 Μονάδα, 50 Ταξιαρχία, 60 Μεραρχία (70 is kept free). */
export type Tier = 10 | 20 | 30 | 40 | 50 | 60;

/** The stable key of a tier. */
export type TierKey = 'post' | 'platoon' | 'company' | 'unit' | 'brigade' | 'division';

/** Grammatical gender of the tier noun: masculine, feminine, neuter. */
export type Gender = 'm' | 'f' | 'n';

/** The lower-case noun of a tier in the forms a file or a sentence needs. */
export interface LowerForms {
  one: string;
  many: string;
  gen: string;
  acc: string;
  /** The plural genitive: «λόχων». */
  genMany: string;
}

/** One tier with every form. The call sites pick the field; no site builds a form from another. */
export interface TierRow {
  tier: Tier;
  /** The stored `level` this tier is written as (an older app reads only the three old levels). */
  level: OrgLevel;
  key: TierKey;
  /** The tile title: «Λόχος / Ίλη». */
  title: string;
  /** The noun as a title: «Λόχος». */
  noun: string;
  gender: Gender;
  /** With the article, lower case: «ο Λόχος». */
  the: string;
  /** The own office as a subject of the switch: «Ο λόχος» (company keeps its lower case word). */
  self: string;
  /** The article and noun as an object: «τον Λόχο». */
  acc: string;
  /** «στον Λόχο». */
  at: string;
  /** «Όλος ο Λόχος». */
  all: string;
  /** «όλο τον Λόχο». */
  allAcc: string;
  /** «του Λόχου». */
  gen: string;
  /** «αυτού του Λόχου». */
  thisGen: string;
  /** The noun as a lower-case word: «λόχος», «λόχοι», «λόχου», «λόχο». */
  lower: LowerForms;
  /** The paper word in capitals: «ΛΟΧΟΣ». */
  paper: string;
  /** What an office of this tier has below, as a plural object («λόχους / ίλες»); null for the lowest tier. */
  has: string | null;
}

/** The tiers, from the lowest. The three old levels are 30, 40 and 50. */
export const TIERS: readonly TierRow[] = [
  {
    tier: 10,
    level: 'company',
    key: 'post',
    title: 'Φυλάκιο',
    noun: 'Φυλάκιο',
    gender: 'n',
    the: 'το Φυλάκιο',
    self: 'Το Φυλάκιο',
    acc: 'το Φυλάκιο',
    at: 'στο Φυλάκιο',
    all: 'Όλο το Φυλάκιο',
    allAcc: 'όλο το Φυλάκιο',
    gen: 'του Φυλακίου',
    thisGen: 'αυτού του Φυλακίου',
    lower: { one: 'φυλάκιο', many: 'φυλάκια', gen: 'φυλακίου', acc: 'φυλάκιο', genMany: 'φυλακίων' },
    paper: 'ΦΥΛΑΚΙΟ',
    has: null,
  },
  {
    tier: 20,
    level: 'company',
    key: 'platoon',
    title: 'Διμοιρία / Ουλαμός',
    noun: 'Διμοιρία',
    gender: 'f',
    the: 'η Διμοιρία',
    self: 'Η Διμοιρία',
    acc: 'τη Διμοιρία',
    at: 'στη Διμοιρία',
    all: 'Όλη η Διμοιρία',
    allAcc: 'όλη τη Διμοιρία',
    gen: 'της Διμοιρίας',
    thisGen: 'αυτής της Διμοιρίας',
    lower: { one: 'διμοιρία', many: 'διμοιρίες', gen: 'διμοιρίας', acc: 'διμοιρία', genMany: 'διμοιριών' },
    paper: 'ΔΙΜΟΙΡΙΑ',
    has: 'φυλάκια',
  },
  {
    tier: 30,
    level: 'company',
    key: 'company',
    title: 'Λόχος / Ίλη',
    noun: 'Λόχος',
    gender: 'm',
    the: 'ο Λόχος',
    self: 'Ο λόχος',
    acc: 'τον Λόχο',
    at: 'στον Λόχο',
    all: 'Όλος ο Λόχος',
    allAcc: 'όλο τον Λόχο',
    gen: 'του Λόχου',
    thisGen: 'αυτού του Λόχου',
    lower: { one: 'λόχος', many: 'λόχοι', gen: 'λόχου', acc: 'λόχο', genMany: 'λόχων' },
    paper: 'ΛΟΧΟΣ',
    has: 'διμοιρίες / ουλαμούς',
  },
  {
    tier: 40,
    level: 'unit',
    key: 'unit',
    title: 'Μονάδα',
    noun: 'Μονάδα',
    gender: 'f',
    the: 'η Μονάδα',
    self: 'Η Μονάδα',
    acc: 'τη Μονάδα',
    at: 'στη Μονάδα',
    all: 'Όλη η Μονάδα',
    allAcc: 'όλη τη Μονάδα',
    gen: 'της Μονάδας',
    thisGen: 'αυτής της Μονάδας',
    lower: { one: 'μονάδα', many: 'μονάδες', gen: 'μονάδας', acc: 'μονάδα', genMany: 'μονάδων' },
    paper: 'ΜΟΝΑΔΑ',
    has: 'λόχους / ίλες',
  },
  {
    tier: 50,
    level: 'brigade',
    key: 'brigade',
    title: 'Ταξιαρχία',
    noun: 'Ταξιαρχία',
    gender: 'f',
    the: 'η Ταξιαρχία',
    self: 'Η Ταξιαρχία',
    acc: 'την Ταξιαρχία',
    at: 'στην Ταξιαρχία',
    all: 'Όλη η Ταξιαρχία',
    allAcc: 'όλη την Ταξιαρχία',
    gen: 'της Ταξιαρχίας',
    thisGen: 'αυτής της Ταξιαρχίας',
    lower: { one: 'ταξιαρχία', many: 'ταξιαρχίες', gen: 'ταξιαρχίας', acc: 'ταξιαρχία', genMany: 'ταξιαρχιών' },
    paper: 'ΤΑΞΙΑΡΧΙΑ',
    has: 'μονάδες',
  },
  {
    tier: 60,
    level: 'brigade',
    key: 'division',
    title: 'Μεραρχία',
    noun: 'Μεραρχία',
    gender: 'f',
    the: 'η Μεραρχία',
    self: 'Η Μεραρχία',
    acc: 'τη Μεραρχία',
    at: 'στη Μεραρχία',
    all: 'Όλη η Μεραρχία',
    allAcc: 'όλη τη Μεραρχία',
    gen: 'της Μεραρχίας',
    thisGen: 'αυτής της Μεραρχίας',
    lower: { one: 'μεραρχία', many: 'μεραρχίες', gen: 'μεραρχίας', acc: 'μεραρχία', genMany: 'μεραρχιών' },
    paper: 'ΜΕΡΑΡΧΙΑ',
    has: 'ταξιαρχίες',
  },
];

/** The default tier of each stored level: the three offices the app had before Phase 5. */
const DEFAULT: Record<OrgLevel, Tier> = { company: 30, unit: 40, brigade: 50 };

/** The part of an office the tier rules read: `readOffice` output, a child, a parent. */
export type Tiered = Pick<Office, 'level' | 'tier'>;

/** The stored `level` a tier is written as (10/20/30 company, 40 unit, 50/60 brigade), or null for a number that is no tier. */
export const levelOfTier = (tier: number): OrgLevel | null => TIERS.find((r) => r.tier === tier)?.level ?? null;

/** True when `n` is one of the six tiers. */
export const isTier = (n: unknown): n is Tier => typeof n === 'number' && TIERS.some((r) => r.tier === n);

/** The tier of an office: its `tier` when that tier is stored as the office's `level`, else the default of the level. */
export function tierOf(o: Tiered): Tier {
  return isTier(o.tier) && levelOfTier(o.tier) === o.level ? o.tier : DEFAULT[o.level];
}

/** What a word helper accepts: an office, a tier number or a bare old level (= the default tier of that level). */
export type TierIn = Tiered | Tier | OrgLevel;

/** The row of an office, of a tier number or of an old level. */
export function tierRow(o: TierIn): TierRow {
  const t = typeof o === 'number' ? o : typeof o === 'string' ? DEFAULT[o] : tierOf(o);
  return TIERS.find((r) => r.tier === t) ?? TIERS[2];
}

/** The next lower tier, or null for the lowest (10). */
export function belowTier(t: Tier): Tier | null {
  const i = TIERS.findIndex((r) => r.tier === t);
  return i > 0 ? TIERS[i - 1].tier : null;
}

/** The tiers an office of tier `self` may invite below it: every tier under it, the next one down first. Empty for 10. */
export const belowTiers = (self: Tier): Tier[] =>
  TIERS.filter((r) => r.tier < self)
    .map((r) => r.tier)
    .reverse();

/** The tier all offices share, or null when the list is empty or mixed. */
export function sameTier(offices: readonly Tiered[]): Tier | null {
  if (offices.length === 0) return null;
  const first = tierOf(offices[0]);
  return offices.every((o) => tierOf(o) === first) ? first : null;
}

/** The article for a noun in the nominative: «ο», «η», «το». */
export const articleOf = (g: Gender): string => (g === 'm' ? 'ο' : g === 'f' ? 'η' : 'το');

/** The article in the accusative: «τον», «την», «το». */
export const articleAcc = (g: Gender): string => (g === 'm' ? 'τον' : g === 'f' ? 'την' : 'το');

/** The article in the genitive: «του», «της», «του». */
export const articleGen = (g: Gender): string => (g === 'f' ? 'της' : 'του');

/** «Ο» / «Η» / «Το» at the start of a sentence. */
export const articleCap = (g: Gender): string => (g === 'm' ? 'Ο' : g === 'f' ? 'Η' : 'Το');

/** The paper word of the offices below in capitals: «ΛΟΧΟΣ» when all are one tier, else «ΓΡΑΦΕΙΟ» (also with no office). */
export function sumPaperWord(offices: readonly Tiered[]): string {
  const t = sameTier(offices);
  return t === null ? 'ΓΡΑΦΕΙΟ' : tierRow(t).paper;
}

/** The lower-case word for each office below: «λόχο» (all one tier), else «γραφείο» (also with no office): «ανά λόχο», «κάθε λόχο». */
export function eachNoun(offices: readonly Tiered[]): string {
  const t = sameTier(offices);
  return t === null ? 'γραφείο' : tierRow(t).lower.acc;
}

/** The lower-case forms of the offices one step below an office of this tier; null for the lowest tier. */
export function belowForms(o: TierIn): LowerForms | null {
  const b = belowTier(tierRow(o).tier);
  return b === null ? null : tierRow(b).lower;
}

/** The one line of help under a tier tile: «Όπως σήμερα» for a company, else «Έχει μονάδες από κάτω». */
export const tierHelp = (o: TierIn): string => {
  const r = tierRow(o);
  return r.tier === 30 ? 'Όπως σήμερα' : r.has ? 'Έχει ' + r.has + ' από κάτω' : 'Δεν έχει γραφεία από κάτω';
};

/** The one line under each tier tile of the card «Επίπεδο γραφείου» and of the first start (L5.2). */
const TILE_HELP: Record<Tier, string> = {
  10: 'Κάτω από διμοιρία ή λόχο / ίλη',
  20: 'Κάτω από λόχο / ίλη',
  30: 'Όπως σήμερα',
  40: 'Έχει λόχους / ίλες από κάτω',
  50: 'Έχει μονάδες από κάτω',
  60: 'Έχει ταξιαρχίες από κάτω',
};

/** The tile choices: the six tiers from the lowest, each with its title and one line of help. */
export const tierChoices = (): { tier: Tier; level: OrgLevel; title: string; help: string }[] =>
  TIERS.map((r) => ({ tier: r.tier, level: r.level, title: r.title, help: TILE_HELP[r.tier] }));

/** The row all the offices share, or null when the list is empty or mixed (the caller then says «γραφεία» / «γραφείο»). */
export const commonRow = (offices: readonly Tiered[]): TierRow | null => {
  const t = sameTier(offices);
  return t === null ? null : tierRow(t);
};

/** «στη Μονάδα» for the office above, or the default «στη Μονάδα» when there is none (a text said before the check). */
export const parentAt = (parent?: Tiered): string => tierRow(parent ?? 40).at;

/** «τη Μονάδα» for the office above, with the same default. */
export const parentAcc = (parent?: Tiered): string => tierRow(parent ?? 40).acc;

/** «Προς τη Μονάδα» or «Προς την Ταξιαρχία» (the card of «Σήμερα»); `parent` = the office above. */
export const toParentTitle = (parent: TierIn): string => 'Προς ' + tierRow(parent).acc;
