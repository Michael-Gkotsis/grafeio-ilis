// Who is unarmed on a day, and the «Αυστηρά άοπλη» duty that wants the unarmed first.
//
// Purpose: `isUnarmed` (moved verbatim from strictUnarmed.ts, which re-exports it), `strictOnly` / `STRICT_ONLY_TXT`
//   (main #527), and the «Χαλαρά» armed seat of PD.1 (`looseArmed`, `looseLets`, `armBlock`, `LOOSE_ARMED_TXT`).
// Does NOT: order the posts or pick a person (strictUnarmed.ts, rotation.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: monthPlan.ts needs `isUnarmed`; from strictUnarmed.ts (which imports holdBack -> fairness -> monthPlan) that
//   was an import cycle, so these two live in a lower file.
// Covering tests: test/strict.test.ts, test/armed.test.ts, test/strict-unarmed-service.test.ts, test/pd1-loose.test.ts.
import type { ISODate } from '../lib/dates';
import { allBlocks, manOf } from './capability';
import { personMap } from './indexes';
import { dutyBlock } from './leaveHours';
import { postsOn } from './posts';
import { dutyMin, statusesFrom } from './statuses';
import { capBlock, lyBlk } from './whoDoes';
import type { DutyKind, Post } from '../model/duty';
import { blocksOf, rootOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { type Blk, siIsUnarmed } from '../people/si';
import type { Settings } from '../model/settings';
import { statIsUnarmed } from '../statuses/stat';

/**
 * The duties the «is he armed at all» questions read: those of the form in use. Λ/Υ and Δ/Υ count only when armed (as
 * the Σ.Ι. table reads them, `lyBlk`).
 */
export function armBlocks(st: Settings): (Blk & { kind?: DutyKind })[] {
  return (blocksOf(st) || st.blocks)
    .filter((b) => !b.hidden && (b.kind !== 'ly' || b.armed))
    .map((b) => (b.kind === 'ly' ? lyBlk(st, b.id, true) : b));
}
/**
 * Unarmed for a day: ΕΑ/ΕΟ/ΣΤΕΠ (not an armed post), a Σ.Ι. without οπλοφύλακας and σκοπιά (Ι3 ΑΟΠΛΟ, Ι4, or whatever
 * the user set in the Σ.Ι. table), or «does not do» by hand in all the armed kinds.
 * @decision λοχίας 11/10: «Αυστηρά Άοπλοι», switched on/off in the Κανόνες.
 */
export function isUnarmed(s: AppState, date: ISODate, pid: number): boolean {
  const blocks = armBlocks(s.settings);
  if (statusesFrom(live(s), pid, date, dutyMin(s.settings)).some((x) => statIsUnarmed(x, blocks, s.settings.lists)))
    return true;
  const p = personMap(s.people).get(pid);
  if (!p) return false;
  if (siIsUnarmed(p, blocks, s.settings.lists)) return true;
  const armed = postsOn(s.settings, date).filter((x) => x.armed);
  const c = s.caps[pid] || {};
  const own = new Set(
    allBlocks(s.settings)
      .filter((b) => b.custom)
      .map((b) => b.id),
  );
  return (
    armed.length > 0 &&
    armed.every((x) => !!manOf(c, rootOf(s.settings, x.block), x.kind, !!x.block && own.has(x.block)))
  );
}

/** The warning of an armed person in a «Αυστηρά άοπλη» duty (shown in the seats, the fill and the checks). */
export const STRICT_ONLY_TXT = 'Αυστηρά άοπλη: ένοπλος μόνο αν δεν υπάρχει άοπλος';
/** The warning of an unarmed man on a «Χαλαρά» armed seat (PD.1, Michael Q4). */
export const LOOSE_ARMED_TXT = 'Χαλαρά ένοπλη: άοπλος γιατί δεν υπήρχε ένοπλος';

/**
 * Does the «Χαλαρά» armed seat `post` let `pid` in as an unarmed man? True only when the seat is `loose`, he is unarmed
 * that day, and the ONLY hard bar is that the seat is armed (the same checks with the seat made unarmed let him in).
 * Leave, hospital, ΣΤΕΠ, rest, limit, «Καμία υπηρεσία» and a hand «Δεν κάνει» of the duty stay hard bars. A seat without
 * `loose` costs nothing (early return).
 * @decision Michael Q4 (PD.1): «Χαλαρά» = armed men first; an unarmed man only when no armed man is free, with a warning.
 * @see test/pd1-loose.test.ts
 */
export function looseLets(s: AppState, date: ISODate, pid: number, post?: Post | null): boolean {
  if (!post?.loose) return false;
  const hard = (x: Post) => dutyBlock(live(s), date, pid, x, s.settings.lists) || capBlock(s, date, pid, x);
  return !!hard(post) && !hard({ ...post, armed: false }) && isUnarmed(s, date, pid);
}

/**
 * True for an UNARMED man on a «Χαλαρά» armed seat: he draws no weapon, so the weapon readers (`armedRows`,
 * `dutyPicks`, `dutyEndOf`) skip his seat. An armed man on the same seat keeps the weapon move. Costs nothing for a
 * seat without `loose` (early return).
 * @decision Michael K3: an unarmed man on a loose armed seat gets no weapon move.
 * @see test/gap-small.test.ts
 */
export function looseNoWeapon(s: AppState, date: ISODate, pid: number, post?: Pick<Post, 'loose'> | null): boolean {
  return !!post?.loose && isUnarmed(s, date, pid);
}

/** The hard bar of the seat: leave / status, then capability; null for a man a «Χαλαρά» armed seat lets in. */
export function armBlock(s: AppState, date: ISODate, pid: number, post?: Post | null): string | null {
  const r = dutyBlock(live(s), date, pid, post, s.settings.lists) || capBlock(s, date, pid, post);
  return r && looseLets(s, date, pid, post) ? null : r;
}

/** The warning of an unarmed man on a «Χαλαρά» armed seat, or null. */
export const looseArmed = (s: AppState, date: ISODate, pid: number, post?: Post | null): string | null =>
  looseLets(s, date, pid, post) ? LOOSE_ARMED_TXT : null;

/**
 * «Αυστηρά άοπλη» duty or seat (BlockDef.only / `Post.only`): a person who is not unarmed goes in only when nobody else
 * can, like `lastResort` (not a hard bar: an armed person fills the seat when no unarmed person is free). A `loose`
 * armed seat (PD.1) answers with `LOOSE_ARMED_TXT` for an unarmed man, so every place that shows this warning shows it
 * too. Without the fields it costs nothing and gives null.
 * @decision Michael 3/12 (main #527): armed = last choice.
 * @see test/strict-unarmed-service.test.ts, test/pd1-loose.test.ts
 */
export function strictOnly(
  s: AppState,
  date: ISODate,
  pid: number,
  post?: { only?: 'unarmed'; loose?: true } | null,
): string | null {
  if (!post) return null;
  if (post.loose) return looseArmed(s, date, pid, post as Post);
  return post.only === 'unarmed' && !isUnarmed(s, date, pid) ? STRICT_ONLY_TXT : null;
}
