// Duty kinds and the shape of a duty form: posts, blocks and phases (the types and the label tables).
//
// Purpose: `DutyKind` with its labels and codes, the capability kinds, `PostDef`, `BlockDef`, `PhaseDef`, `Post`.
// Does NOT: build posts from blocks (blocks.ts), hold the default forms (defaultBlocks.ts) or read Settings.
// Owner layer: core/model (no fs, no Electron, no React).
// Why: posts and blocks are the layout of «ΦΡΟΥΡΑ»; their codes (Θ1α, Μ2, ΛΥ…) are exact and frozen.
// Covering tests: test/own-phases.test.ts, test/codes.test.ts.
import type { OwnCond } from './ownCond';
import type { ShiftDef } from './shifts';
import type { ISODate } from '../lib/dates';

/** Kind of a duty: Λ/Υ-Δ/Υ, room guard, weapon guard, sentry, kitchen, ΤΑΕ, other. */
export type DutyKind = 'ly' | 'th' | 'op' | 'sk' | 'mg' | 'tae' | 'other';
export const KIND_LBL: Record<DutyKind, string> = {
  ly: 'Λ/Υ',
  th: 'Θαλ.',
  op: 'Οπλ.',
  sk: 'Σκοπ.',
  mg: 'Μαγ.',
  tae: 'ΤΑΕ',
  other: 'Άλλη',
};
export const KIND_NAME: Record<DutyKind, string> = {
  ly: 'Λ/Υ - Δ/Υ',
  th: 'Θαλαμοφύλακας',
  op: 'Οπλοφύλακας',
  sk: 'Σκοπιά',
  mg: 'Μαγειρεία',
  tae: 'ΤΑΕ',
  other: 'Άλλη υπηρεσία (π.χ. πύλη)',
};
// Code in the duty check (sample 03) and in the prevented calendar (sample 14)
export const KIND_CODE: Record<DutyKind, string> = {
  ly: 'ΛΥ',
  th: 'Θ',
  op: 'ΟΠ',
  sk: 'Σ',
  mg: 'Μ',
  tae: 'Τ',
  other: 'Υ',
};
// Kinds set per person in «Δυνατότητα υπηρεσιών» (sample 02)
export const CAP_KINDS: [DutyKind, string][] = [
  ['th', 'Θαλαμοφύλακας'],
  ['op', 'Οπλοφύλακας'],
  ['mg', 'Μαγειρεία'],
  ['sk', 'Σκοπιά'],
  ['tae', 'ΤΑΕ'],
  ['other', 'Άλλες (πύλη κ.λπ.)'],
];
export const CAP_ACC: Partial<Record<DutyKind, string>> = {
  th: 'θαλαμοφύλακα',
  op: 'οπλοφύλακα',
  mg: 'μαγειρεία',
  sk: 'σκοπιά',
  tae: 'ΤΑΕ',
  other: 'άλλη υπηρεσία',
};
/**
 * A post of a duty. code: the post code in the duty check (Θ1α, Μ2, ΛΥ…), changed in Settings.
 * grp (Michael, 4/11): number (from 0) in duties without rot that have 2+ people in the same number; posts with the
 * same
 * grp = one number, with the same hours.
 */
export interface PostDef {
  k: string;
  label: string;
  short: string;
  rot?: number | null;
  grp?: number;
  hrs?: string;
  hidden?: boolean;
  // gone (Michael 1/12): only for Λ/Υ and Δ/Υ (each post on its own): deleted on that day. It is also hidden and stays in
  // the data for the past days. An inactive Λ/Υ or Δ/Υ = hidden without gone.
  gone?: ISODate;
  code?: string;
  // unarmed (main #431): a seat of an armed duty that works like a seat of an unarmed one (Σ.Ι., ΕΑ, ΕΟ enter, no
  // weapon); only when the duty is armed, otherwise ignored
  unarmed?: boolean;
}
/**
 * A block of posts (one duty). armWeapon (Michael, 24/10): in armed duties, «own» (default, no field) = each person
 * draws
 * his own weapon in his number; «post» = one weapon of the post, handed from hand to hand at the changes (armed.ts).
 * hkCol (Michael, 17/11): the ΗΚΑΙ column where the people on this duty count (a key of HK_K or HK_A, `svcColOf`). Missing =
 * as always (cooking `mag`, the others `yp`). An absent column = the duty is outside the camp: absent in the ΗΚΑΙ, in the
 * Δύναμη and in Σήμερα, and the weapon is ΑΠΩΝ.
 */
export interface BlockDef {
  id: string;
  kind: DutyKind;
  name: string;
  armed: boolean;
  posts: PostDef[];
  custom?: boolean;
  /**
   * How heavy one duty of this service is, 0,5 to 5 in halves; missing = 1. Read only for the ORDER, and only with
   * `Rules.weigh`; soldiers' services. @decision Michael 01/01/2027
   */
  weight?: number;
  hidden?: boolean;
  // gone (Michael 1/12): a deleted duty = the day it was deleted. It is always hidden too (inactive, no keep): every
  // existing filter keeps it out of the posts, the auto-fill, the form and the choices, while it stays in the data: past
  // duties keep their code, and its post keys and codes stay taken (never given again).
  gone?: ISODate;
  // keep (Michael 24/11): an inactive duty (hidden) that STAYS on the form: not in the schedule, its block shows empty (without keep, an inactive duty leaves the form)
  keep?: boolean;
  shift?: ShiftDef | null;
  armWeapon?: 'own' | 'post';
  hkCol?: string;
  // «Ποιοι την κάνουν» (Michael 24/11): 'cadre' = «Μόνο στελέχη»: filled only with members of the group `cadreGroup` (an id of the groups
  // of the cadre schedule); `cadreAs` = the service of the cadre schedule it counts as (default: the first of the group). Missing = soldiers.
  who?: 'cadre';
  cadreGroup?: string;
  cadreAs?: string;
  // from/to (Michael 1/12): «Πότε ισχύει: Από–έως» (both or one). Outside these days the duty does not exist that day
  // (Θέσεις, auto-fill, ΦΡΟΥΡΑ, Οπλισμός); past duties stay.
  from?: ISODate;
  to?: ISODate;
  // of: «Νέα έκδοση από…» = the id of the first duty (always the first, never a copy of a copy). It counts together with
  // the first one in fairness and has the same column in the Έλεγχος υπηρεσιών.
  of?: string;
  // stay (Michael 1/12): «Ίδια άτομα για X μέρες»; see StayDef. Missing = as always.
  stay?: StayDef;
  // only (Michael 3/12, main #527): «Αυστηρά άοπλη» = a duty without a weapon where the unarmed go first; an armed person
  // only when no unarmed person is free (with a warning). Counts only when !armed and not for «Μόνο
  // στελέχη»; missing = as always.
  only?: 'unarmed';
  // armLoose (PD.1, Michael Q4): the ARMED seats are «Χαλαρά»: armed men first; when none is free an unarmed man goes in,
  // with a warning. Only when armed (not «Μόνο στελέχη»); missing = «Αυστηρά» = as always.
  armLoose?: true;
  // essoShare (PD.2a, Michael 15/12): «Μοιράζεται με την ΕΣΣΟ»: the men of a guest ΕΣΣΟ may take it too (one fairness order); missing =
  // organic men only. Counts only while the guests count (core/esso/guests.ts); an older version ignores it
  essoShare?: true;
  // unarmedStrict (PD.1): the UNARMED seats (`PostDef.unarmed`) of an ARMED duty are «Αυστηρά»: the unarmed go first,
  // an armed man only as the last choice. Only when armed and the duty has unarmed seats; missing = as always.
  unarmedStrict?: true;
  // need (Michael 1/1/2027): «Ζητά από τα δικά μου πεδία»: ALL the conditions hold together on the day of the duty.
  // Missing = asks for nothing. An older version ignores it and fills without it
  need?: BlockNeed;
  // withPost (Michael 2/1/2027): «Μπαίνουν αυτόματα και όσοι έχουν πόστο»; only Λ/Υ and Δ/Υ; missing = off
  withPost?: true;
}
/**
 * The own-field values a service asks for (core/duty/needRule.ts). `loose` = «Χαλαρά»: a man without them is the last
 * choice, with a warning; missing = «Αυστηρά»: he never goes in by himself.
 */
export interface BlockNeed {
  list: OwnCond[];
  loose?: true;
}
/**
 * «Ίδια άτομα για X μέρες» of a duty (Michael 1/12, main #435): periods of `days` days counted from the day `from`. On
 * the 1st day of a period the fairness order picks; on the other days each post keeps the same person.
 */
export interface StayDef {
  /** The length of a period in days, 2 to 31. */
  days: number;
  /** The first day of the first period. */
  from: ISODate;
  /**
   * «Αλλαγή στις» (Michael 3/12, main #526): HH:MM, the hour the team changes. It counts only in the leave and out
   * checks (core/duty/stay.ts `stayAt`); missing = the hours of each post.
   */
  at?: string;
}
// Duty form: ΣΒΕΝ, ΣΠΕΝ or the user's own (Michael, 22/10: «dropdown και λίστα»). His own has duties of its own and is
// written to Excel with the ΣΒΕΝ or ΣΠΕΝ form (base), under its own name.
export type BasePhase = 'sven' | 'spen';
export type Phase = string;
export const PHASE_NAME: Record<BasePhase, string> = { sven: 'ΣΒΕΝ', spen: 'ΣΠΕΝ' };
export interface PhaseDef {
  id: string;
  name: string;
  base: BasePhase;
  blocks: BlockDef[];
  // gone (Michael 1/12): a deleted own form that had history: hidden everywhere, kept in the data so that past duties
  // keep their codes.
  gone?: ISODate;
}
/** A post resolved for a day: its block, kind, armed flag and the hours (slots) it works. */
export interface Post extends PostDef {
  block: string;
  kind: DutyKind;
  armed: boolean;
  slots: string[] | null;
  hours: string;
  cyc?: number;
  hkCol?: string;
  /** The id of the first duty of a «Νέα έκδοση» (BlockDef.of). */
  of?: string;
  /** «Ίδια άτομα για X μέρες» of its duty (BlockDef.stay). */
  stay?: StayDef;
  /** «Αυστηρά άοπλη» of its duty (BlockDef.only); set only when it counts (see `buildPosts`). */
  only?: 'unarmed';
  /** «Χαλαρά» armed seat of its duty (BlockDef.armLoose, PD.1); set only when it counts (see `buildPosts`). */
  loose?: true;
  /** What its service asks for of the own fields (`BlockDef.need`, the same object). */
  need?: BlockNeed;
  /** The automatic fill also puts a man with a «Πόστο» here (`BlockDef.withPost`, Λ/Υ and Δ/Υ). */
  withPost?: true;
}
