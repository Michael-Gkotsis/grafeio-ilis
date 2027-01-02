// Which statuses of a στέλεχος use a quota, and which are leaves.
//
// Purpose: `usesQuota` and `isLeave`.
// Does NOT: count days (balance.ts, leaveDays.ts). Why: apart from balance.ts (file size limit).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Covering test: test/cadre-balance.test.ts, test/cadre-leave-known.test.ts.
import type { LeaveQuota } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import { cadreAbsOf } from '../people/kinds';
import { itemKey } from '../people/ranks';
import { cadrePageOf } from './cadrePage';

/** The status kind uses the quota: by its code, or by its name (a status of the user). */
export function usesQuota(q: LeaveQuota, kind: string, lists: Settings['lists']): boolean {
  if (q.kinds.includes(kind)) return true;
  const k = cadreAbsOf(kind, lists);
  if (!k) return false;
  return q.kinds.includes(k[0]) || q.kinds.some((x) => itemKey(x) === itemKey(k[1]));
}

/** A leave: it uses a quota, or its ΗΚΑΙ column is one of the page «Άδειες». */
export const isLeave = (quotas: LeaveQuota[], kind: string, lists: Settings['lists']): boolean =>
  quotas.some((q) => usesQuota(q, kind, lists)) || cadrePageOf(cadreAbsOf(kind, lists)?.[2]) === 'leave';
