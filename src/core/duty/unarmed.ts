// Who is unarmed on a day, and the «Αυστηρά άοπλη» duty that wants the unarmed first.
//
// Purpose: `isUnarmed` (moved verbatim from strictUnarmed.ts, which re-exports it), `strictOnly` / `STRICT_ONLY_TXT`
//   (main #527).
// Does NOT: order the posts or pick a person (strictUnarmed.ts, rotation.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: monthPlan.ts needs `isUnarmed`; from strictUnarmed.ts (which imports holdBack -> fairness -> monthPlan) that
//   was an import cycle, so these two live in a lower file.
// Covering tests: test/strict.test.ts, test/armed.test.ts, test/strict-unarmed-service.test.ts.
import type { ISODate } from '../lib/dates';
import { allBlocks, manOf } from './capability';
import { personMap } from './indexes';
import { postsOn } from './posts';
import { dutyMin, statusesFrom } from './statuses';
import { blocksOf, rootOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { live } from '../people/kinds';
import { siIsUnarmed } from '../people/si';
import { statIsUnarmed } from '../statuses/stat';

/**
 * Unarmed for a day: ΕΑ/ΕΟ/ΣΤΕΠ (not an armed post), a Σ.Ι. without οπλοφύλακας and σκοπιά (Ι3 ΑΟΠΛΟ, Ι4, or whatever
 * the user set in the Σ.Ι. table), or «does not do» by hand in all the armed kinds.
 * @decision λοχίας 11/10: «Αυστηρά Άοπλοι», switched on/off in the Κανόνες.
 */
export function isUnarmed(s: AppState, date: ISODate, pid: number): boolean {
  const blocks = (blocksOf(s.settings) || s.settings.blocks).filter((b) => !b.hidden && b.kind !== 'ly');
  if (statusesFrom(live(s), pid, date, dutyMin(s.settings)).some((x) => statIsUnarmed(x, blocks, s.settings.lists)))
    return true;
  const p = personMap(s.people).get(pid);
  if (!p) return false;
  if (siIsUnarmed(p, blocks, s.settings.lists)) return true;
  const armed = postsOn(s.settings, date).filter((x) => x.armed && x.kind !== 'ly');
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
/**
 * «Αυστηρά άοπλη» duty (BlockDef.only): a person who is not unarmed goes in only when nobody else can, like `lastResort`
 * (not a hard bar: an armed person fills the seat when no unarmed person is free). Without the field it costs nothing
 * and gives null.
 * @decision Michael 3/12 (main #527): armed = last choice.
 * @see test/strict-unarmed-service.test.ts
 */
export function strictOnly(s: AppState, date: ISODate, pid: number, post?: { only?: 'unarmed' } | null): string | null {
  return post?.only === 'unarmed' && !isUnarmed(s, date, pid) ? STRICT_ONLY_TXT : null;
}
