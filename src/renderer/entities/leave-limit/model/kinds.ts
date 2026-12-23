// What a leave window needs to know about the leave kinds: the ready ones and the days that are not charged.
// Purpose: `readyKinds` (badge, «Σπάνιες», «Άτυπη») and `proposedFree` (the number a leave gets when nobody types one).
// Does NOT: judge a leave (model/gate.ts) or draw.
// Owner layer: renderer/entities/leave-limit (pure). Why: the declaration and the requests show the same lists and numbers.
// @decision Michael 23/12 (ΦΕΚ proposals 16, 9 and 8).
// Covering test: test/leave-ready-ui.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { ruleFor } from '../../../../core/leaves/balance';
import { edgeDays } from '../../../../core/leaves/freeDays';
import { ruleOf } from '../../../../core/leaves/rules';
import type { AppState } from '../../../../core/model/state';
import { listRows } from '../../../../core/people/ranks';
import { READY_LEAVES } from '../../../../core/people/readyItems';

/** A ready leave kind as a list shows it (`away` = in no column of the ΗΚΑΙ). */
export interface ReadyKind {
  name: string;
  badge: string;
  rare: boolean;
  away: boolean;
}

/** The ready leave kinds the unit's list shows; the unit's own kind of the same name is a normal one. */
export function readyKinds(settings: AppState['settings']): ReadyKind[] {
  const rows = listRows(settings.lists, 'leaveKinds', { border: !!settings.border });
  return rows.flatMap((r) => {
    const ready = r.ready && !r.hidden ? READY_LEAVES.find((x) => x.item.name === r.name) : undefined;
    return ready ? [{ name: r.name, badge: ready.badge, rare: ready.rare, away: r.col === '-a' }] : [];
  });
}

/** True when the rule of `key` says holidays at the two ends are free, for any of the men (their sets may differ). */
export function hasFreeDays(
  s: Pick<AppState, 'people' | 'settings' | 'statuses'>,
  pids: number[],
  key: string,
): boolean {
  const men = pids.length ? s.people.filter((p) => pids.includes(p.id)) : [undefined];
  return men.some((p) => (p ? ruleFor(s, p, key) : ruleOf(s.settings, key)).offDays);
}

/** The days a new leave does not charge when nobody typed a number: the holidays and weekends at its two ends, or 0. */
export const proposedFree = (
  s: Pick<AppState, 'people' | 'settings' | 'statuses'>,
  pids: number[],
  key: string,
  from: ISODate,
  to: ISODate,
): number => (hasFreeDays(s, pids, key) && to >= from ? edgeDays(s.settings, from, to).length : 0);
