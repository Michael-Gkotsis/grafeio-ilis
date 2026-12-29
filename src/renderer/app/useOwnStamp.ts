// Counts the changes of the own office that the total of all offices holds.
//
// Purpose: `useOwnStamp` (a ref with a number that grows when a counted part of the own state changes, and `back` =
//   a screen of the copy is shown again).
// Does NOT: read a copy (ScopeProvider.tsx does, when the number moved since it read).
// Owner layer: renderer/app. Why: the own office is inside «Όλη η Μονάδα», so a change on one of its own pages makes the
//   shown total old. The store keeps the reference of an unchanged part, so the check costs nothing.
// Covering test: test/levels-joined-state.test.ts.
import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import { ownCounts } from '../../core/org';
import type { AppState } from '../../shared/domain';

const PARTS = [
  'people',
  'gone',
  'statuses',
  'requests',
  'cadreList',
  'cadreAbs',
  'cadreDuties',
  'cadreDutyOf',
  'cadreNoDuty',
  'cadreGrants',
  'guards',
  'dutyLog',
  'dutyOnce',
  'dutyHand',
  'baseline',
  'hkaiManual',
  'imer',
  'settings',
  'rules',
] as const;

/** True when the total would differ: a counted part changed and the own office has, or had, people. */
export const ownChanged = (was: AppState, now: AppState): boolean =>
  was !== now && PARTS.some((k) => was[k] !== now[k]) && (ownCounts(was) || ownCounts(now));

export function useOwnStamp(own: AppState): { stamp: MutableRefObject<number>; backs: number; back: () => void } {
  const stamp = useRef(0);
  const last = useRef(own);
  const [backs, setBacks] = useState(0);
  const back = useCallback(() => setBacks((n) => n + 1), []);
  if (ownChanged(last.current, own)) stamp.current += 1;
  last.current = own;
  return { stamp, backs, back };
}
