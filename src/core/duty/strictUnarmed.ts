// «Αυστηρά Άοπλοι» (λοχίας, 11/10): the unarmed people, the order of the posts they get first, and the pick.
//
// Purpose: `strictOrder` / `strictKeys` / `strictTier` / `STRICT_SK` / `strictKeyTxt` / `strictPick`; re-exports
//   `isUnarmed` and `strictOnly` from unarmed.ts.
// Does NOT: rotate the services (rotation.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: The switch is closed/opened in the Κανόνες. When it is on, free unarmed people go first in the posts of their
//   tier.
// Covering tests: test/strict.test.ts, test/armed.test.ts, test/duty-fuzz*.test.ts.
import type { ISODate } from '../lib/dates';
import { allBlocks } from './capability';
import { armedLeft, armedNeeded } from './holdBack';
import { needWarn } from './needRule';
import { isUnarmed, strictOnly } from './unarmed';
import { wishPenalty } from './wishes';
import type { Post } from '../model/duty';
import { DEFAULT_STRICT_ORDER, type Rules } from '../model/dutyRules';
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';

export { STRICT_ONLY_TXT, isUnarmed, strictOnly } from './unarmed';

/**
 * The order of the «Αυστηρά Άοπλοι» keys (`rules.strictOrder`, default μαγειρεία, then 2nd-3rd, then 1st-4th number):
 * keys 'mg' μαγειρεία, 'mid' θαλαμοφύλακας (and unarmed οπλοφύλακας) 2nd-3rd number, 'edge' the same 1st-4th, 'b:' + id
 * an own unarmed duty.
 * @decision Michael 1/11: `rules.strictOrder`.
 */
export const strictKeys = (r: Pick<Rules, 'strictOrder'>): readonly string[] =>
  r.strictOrder && r.strictOrder.length ? r.strictOrder : DEFAULT_STRICT_ORDER;

// The tier of a post: its place in the order (1, 2, 3…), or one above the end for all the others (default: 1 μαγειρεία,
// 2, 3, 4 the others).
const tierOf = (x: Post, key: string): boolean => {
  if (key === 'mg') return x.kind === 'mg';
  if (key === 'mid' || key === 'edge')
    return (
      (x.kind === 'th' || (x.kind === 'op' && !x.armed)) &&
      x.rot != null &&
      (key === 'mid') === (x.rot === 1 || x.rot === 2)
    );
  return key.startsWith('b:') && !x.armed && (x.of || x.block) === key.slice(2);
};

/**
 * The tier of a post for a given order of keys (see `tierOf`). An unarmed seat of an armed duty (main #431) that is
 * not in the order comes first, like the unarmed duties.
 */
export function strictTier(x: Post, order: readonly string[] = DEFAULT_STRICT_ORDER): number {
  const i = order.findIndex((k) => tierOf(x, k));
  return i < 0 ? (x.unarmed ? 1 : order.length + 1) : i + 1;
}

/**
 * A σκοπιά that keeps the unarmed out under «Αυστηρά Άοπλοι»: a guard post with a weapon. An unarmed seat of a σκοπιά
 * (main #431, `PostDef.unarmed`) does not keep them out.
 * @see test/unarmed-seats.test.ts
 */
export const skBar = (x: Post): boolean => x.kind === 'sk' && !x.unarmed;

/** The warning text of a σκοπιά where only the armed enter under «Αυστηρά Άοπλοι». */
export const STRICT_SK = 'Αυστηρά Άοπλοι: σκοπιά μόνο ένοπλοι';

/**
 * The name of a key of the order («Μαγειρεία», «2ο-3ο νούμερο», the name of the own duty); empty if the duty does not
 * exist any more.
 */
export function strictKeyTxt(st: Settings, key: string): string {
  if (key === 'mg') return 'μαγειρεία';
  if (key === 'mid') return '2ο-3ο νούμερο';
  if (key === 'edge') return '1ο-4ο νούμερο';
  return key.startsWith('b:') ? allBlocks(st).find((b) => b.custom && b.id === key.slice(2))?.name || '' : '';
}

/**
 * The order with «Αυστηρά Άοπλοι»: in a post of tier 1-3 the unarmed go first (in the fairness order among them),
 * otherwise the normal order. An unarmed person who is needed to fill an armed post of the day (e.g. ΤΑΕ) gets no
 * priority, so that it does not stay empty. In a σκοπιά no unarmed person, not even as the last resort.
 * @decision Michael 3/11: every free unarmed person goes first, not only when it is his turn («δεν μου δούλεψε πλέον»).
 */
export function strictOrder(
  s: AppState,
  date: ISODate,
  x: Post,
  list: Person[],
  people: Person[],
  idx: Map<number, Set<ISODate>>,
  fixed: Set<number>,
  memo?: Map<string, number[]>,
): Person[] {
  if (skBar(x)) return list.filter((p) => !isUnarmed(s, date, p.id));
  const tiers = strictKeys(s.rules);
  if (strictTier(x, tiers) > tiers.length) return list;
  const need = armedLeft(s, date, x.k);
  const keep = need.length
    ? armedNeeded(
        s,
        date,
        need,
        people.filter((p) => !fixed.has(p.id)),
        idx,
        memo,
      )
    : null;
  // every free unarmed person goes first, not only when it is his turn (Michael, 3/11: «δεν μου δούλεψε πλέον»). From
  // 1/11 to 3/11 the priority held only inside the first of the order, as many as the empty posts: then the armed took
  // the μαγειρεία while free unarmed people existed and the switch hardly changed anything. The unarmed do more duties
  // this way (with rest); whoever wants equal duties for everybody switches it off.
  // «Χαλαρά» need: a man without the value stays a last choice, unarmed or not; a wish against the seat too
  const first = list.filter(
    (p) =>
      isUnarmed(s, date, p.id) && !keep?.has(p.id) && !needWarn(s, date, p.id, x) && !wishPenalty(s, date, p.id, x),
  );
  return [...first, ...list.filter((p) => !first.includes(p))];
}

/** The order of a post under «Αυστηρά Άοπλοι» for the people who are allowed in it. */
export const strictPick = (
  s: AppState,
  date: ISODate,
  x: Post,
  list: Person[],
  people: Person[],
  idx: Map<number, Set<ISODate>>,
  fixed: Set<number>,
  memo?: Map<string, number[]>,
): Person | undefined => strictOrder(s, date, x, list, people, idx, fixed, memo)[0];

/** A seat he takes only when nobody else can: «Αυστηρά άοπλη» / «Χαλαρά» armed, or a «Χαλαρά» own-field need. */
export const softSeat = (s: AppState, date: ISODate, pid: number, x: Post): boolean =>
  !!(strictOnly(s, date, pid, x) || needWarn(s, date, pid, x));
