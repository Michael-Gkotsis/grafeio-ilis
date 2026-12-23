// The days of απόσπαση and διάθεση of a conscript, against the limit of the law.
//
// Purpose: `awayKindOf` (is a status an απόσπαση or a διάθεση), `awayCountOf` (his records and the days before he came),
//   `awayUsed` (different days), `reachDay` (the day the count reaches a limit) and `awayLimitOf`.
// Does NOT: change anything, write words for the screen or judge ΕΠΟΠ / ΟΒΑ (the answer for them is `null`).
// Owner layer: core/statuses (no fs, no Electron, no React).
// Why: ν. 5265/2026 (ΦΕΚ Α΄ 3/2026) άρθρο 258: all his θητεία counts, a day once. The app only warns.
// @decision Michael 23/12 (ΦΕΚ proposal 12): ΣΧΟΛΕΙΟ and the unit's own reasons count in neither.
// Covering test: test/away-days.test.ts.
import { addDays, dayOrd, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { leaveSetOf } from '../leaves/sets';
import { daysOfStatuses } from '../leaves/service';
import { itemKey } from '../people/ranks';
import { awayLimitsOf } from './awayLimits';

/** `aps` = απόσπαση, `dia` = διάθεση. */
export type AwayKind = 'aps' | 'dia';
export const AWAY_KINDS: readonly AwayKind[] = ['aps', 'dia'];
/** The words of each kind on the screens. */
export const AWAY_WORD: Record<AwayKind, string> = { aps: 'Απόσπαση', dia: 'Διάθεση' };
/** The keys of `Person.leaveBefore` for the days before he came: no leave kind has them, so no leave counts them. */
export const AWAY_BEFORE: Record<AwayKind, string> = { aps: 'away:aps', dia: 'away:dia' };

const APS_KEY = itemKey('ΑΠΟΣΠΑΣΗ');
const DIA_KEY = itemKey('ΔΙΑΘΕΣΗ');

/** The kind of a move reason (`Status.kind` of an APS; empty = a plain secondment), or null for another reason. */
export function awayKindOfReason(why: string | undefined): AwayKind | null {
  const k = why?.trim() ? itemKey(why) : APS_KEY;
  return k === APS_KEY ? 'aps' : k === DIA_KEY ? 'dia' : null;
}

export const awayKindOf = (s: Pick<Status, 'type' | 'kind'>): AwayKind | null =>
  s.type === 'APS' ? awayKindOfReason(s.kind) : null;

/** A run of days of one record; `open` = it goes on, with no last day. */
export interface AwaySpan {
  from: ISODate;
  to: ISODate;
  open?: boolean;
}

export interface AwayCount {
  /** Days before he came (`Person.leaveBefore`). */
  before: number;
  /** His records of the kind, not `pending`. */
  records: Status[];
  /** One of his αποσπάσεις has the mark «απόφαση». */
  more: boolean;
}

/** True when the limits are about him: a conscript. */
export const awayApplies = (p: Person, s: Pick<AppState, 'settings'>): boolean =>
  leaveSetOf(p, s.settings.lists) === 'con';

/** His records and days of one kind; `skipId` = the record a window corrects now. */
export function awayCountOf(s: Pick<AppState, 'statuses'>, p: Person, kind: AwayKind, skipId?: string): AwayCount {
  const mine = s.statuses.filter((x) => x.pid === p.id && x.id !== skipId && !x.pending && x.type === 'APS');
  return {
    before: Math.max(0, p.leaveBefore?.[AWAY_BEFORE[kind]] || 0),
    records: mine.filter((x) => awayKindOf(x) === kind),
    more: mine.some((x) => x.more && awayKindOf(x) === 'aps'),
  };
}

/** The days a span covers for the count of today: an open one stops at `today`. */
const countedSpan = (s: AwaySpan, today: ISODate): { from: ISODate; to: ISODate } => ({
  from: s.from,
  to: s.open ? today : s.to,
});

/** Different days covered by the spans (an open one up to today) plus the days before. */
export function awayUsed(before: number, spans: readonly AwaySpan[], today: ISODate): number {
  const list = spans.map((x) => countedSpan(x, today)).filter((x) => x.to >= x.from);
  if (!list.length) return before;
  const lo = list.reduce((a, x) => (x.from < a ? x.from : a), list[0].from);
  const hi = list.reduce((a, x) => (x.to > a ? x.to : a), list[0].to);
  return before + daysOfStatuses(list, lo, hi);
}

/** «Goes on» for the walk of `reachDay`: longer than any limit. */
const FOREVER = 1200;

/**
 * The day on which the count reaches `limit`, when every record goes on as long as it says (an open one with no end).
 * null when the days never reach it, or the days before he came already did.
 */
export function reachDay(before: number, spans: readonly AwaySpan[], limit: number): ISODate | null {
  const sorted = spans
    .map((x) => ({ from: x.from, to: x.open ? addDays(x.from, FOREVER) : x.to }))
    .filter((x) => x.to >= x.from)
    .sort((a, b) => a.from.localeCompare(b.from));
  let n = before;
  let reach: ISODate = '';
  for (const x of sorted) {
    const start = reach && x.from <= reach ? addDays(reach, 1) : x.from;
    if (x.to < start) continue;
    const len = dayOrd(x.to) - dayOrd(start) + 1;
    if (n < limit && n + len >= limit) return addDays(start, limit - n - 1);
    n += len;
    reach = x.to;
  }
  return null;
}

/** The limit of a kind for him (`more` = the decision for 15 more days); null = no reminder. */
export function awayLimitOf(s: Pick<AppState, 'settings'>, kind: AwayKind, more: boolean): number | null {
  const l = awayLimitsOf(s.settings);
  if (kind === 'dia') return l.dia;
  return more && l.apsMore !== null && l.aps !== null ? l.apsMore : l.aps;
}
