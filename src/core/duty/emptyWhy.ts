// Why a post stayed empty after the auto-fill (fairness audit 4/12, Michael: «say why the seat is empty»).
//
// Purpose: `emptyWhy`, the ⚠ line for an empty post that only 1-2 people could take, who already hold another post.
// Does NOT: change who goes where (the order of the posts stays the same, Michael 4/12) or fill anything.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: the sergeant sees by name who could have entered and decides whether to change it by hand.
// Covering test: test/empty-seat-why.test.ts.
import { needNames } from './needRule';
import { armBlock } from './unarmed';
import type { ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import { type Person, shortName } from '../model/person';
import type { AppState } from '../model/state';
import { alreadyOn, ruleBlock } from './dutyCheck';
import { dutyPool } from './indexes';
import { personPostsOn } from './posts';

/** «Οδηγός: κενή· κανένας ελεύθερος με Δίπλωμα: Γ ή Δ» for an empty «Αυστηρά» seat; null for any other seat. */
function noneWithNeed(s: AppState, x: Post): string | null {
  if (!x.need || x.need.loose) return null;
  return x.label + ': κενή· κανένας ελεύθερος με ' + needNames(s, x.need);
}

/**
 * «ΠΥΛΗ: κενή· μόνο ο Χ μπορούσε να μπει και είναι ήδη Δ/Υ» when only 1-2 people pass every rule for the empty post
 * `x` and each already holds another post today; null otherwise (few people in general, or someone was free).
 * @decision Michael 4/12 (fairness audit, question: keep Λ/Υ-Δ/Υ first and say why the seat is empty).
 * @see test/empty-seat-why.test.ts
 */
export function emptyWhy(s: AppState, date: ISODate, x: Post, idx: Map<number, Set<ISODate>>): string | null {
  const busy: { p: Person; o: Post }[] = [];
  for (const p of dutyPool(s)) {
    if (
      armBlock(s, date, p.id, x) ||
      ruleBlock(s, date, p.id, idx, x.k)
    )
      continue;
    // somebody was free (e.g. «only if nobody else»): not this case
    if (!alreadyOn(s, date, p.id, x.k)) return null;
    const o = personPostsOn(s, date, p.id)[0];
    if (!o) return null;
    busy.push({ p, o });
    if (busy.length > 2) return noneWithNeed(s, x);
  }
  if (!busy.length) return noneWithNeed(s, x);
  return (
    x.label +
    ': κενή· ' +
    (busy.length === 1
      ? 'μόνο ο ' + shortName(busy[0].p) + ' μπορούσε να μπει και είναι ήδη ' + busy[0].o.label
      : 'μόνο οι ' +
        busy.map((b) => shortName(b.p)).join(', ') +
        ' μπορούσαν να μπουν και είναι ήδη ' +
        busy.map((b) => b.o.label).join(', '))
  );
}
