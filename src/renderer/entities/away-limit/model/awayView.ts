// The words under an απόσπαση or διάθεση that is being written: days so far, days with this one, the limit.
//
// Purpose: `awayView` = the lines and the tick of the decision for 15 more days, for one man or many.
// Does NOT: save anything or block: the law only gets a warning.
// Owner layer: renderer/entities/away-limit. Why: ΦΕΚ proposal 12 (ν. 5265/2026, άρθρο 258).
// @decision Michael 23/12: one man gets his numbers; many men get only the names of those over the limit.
// Covering test: test/away-limits-ui.test.ts.
import { dm, dow, type ISODate } from '../../../../core/lib/dates';
import { shortName } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import {
  AWAY_WORD,
  awayApplies,
  awayCountOf,
  awayLimitOf,
  awayUsed,
  reachDay,
  type AwayKind,
  type AwaySpan,
} from '../../../../core/statuses/awayDays';
import { awayLimitsOf } from '../../../../core/statuses/awayLimits';

/** What the window is about to write. */
export interface AwayAsk {
  pids: readonly number[];
  kind: AwayKind;
  from: ISODate;
  to: ISODate;
  /** No return day. */
  open: boolean;
  /** The tick of this record. */
  more: boolean;
  /** The record the window corrects: it is not counted twice. */
  skipId?: string;
}

export interface AwayView {
  lines: { text: string; warn: boolean }[];
  /** The words of the tick; null = no tick. */
  tick: string | null;
}

/** «Ο νόμος δίνει ως 45, ή 60 με απόφαση.» */
function lawWords(s: Pick<AppState, 'settings'>, kind: AwayKind): string {
  const l = awayLimitsOf(s.settings);
  if (kind === 'dia') return 'Ο νόμος δίνει ως ' + l.dia + '.';
  return 'Ο νόμος δίνει ως ' + l.aps + (l.apsMore === null ? '' : ', ή ' + l.apsMore + ' με απόφαση') + '.';
}

interface Man {
  name: string;
  had: number;
  /** Days with this record; null when it has no return day. */
  total: number | null;
  limit: number;
  /** The mark is on another record of his. */
  marked: boolean;
  /** The day he reaches the limit, for an open record. */
  reach: ISODate | null;
}

function manOf(s: AppState, pid: number, ask: AwayAsk, today: ISODate): Man | null {
  const p = s.people.find((x) => x.id === pid);
  if (!p || !awayApplies(p, s)) return null;
  const c = awayCountOf(s, p, ask.kind, ask.skipId);
  const limit = awayLimitOf(s, ask.kind, ask.more || c.more);
  if (limit === null) return null;
  const spans: AwaySpan[] = [...c.records, { from: ask.from, to: ask.to, open: ask.open }];
  return {
    name: shortName(p),
    had: awayUsed(c.before, c.records, today),
    total: ask.open ? null : awayUsed(c.before, spans, today),
    limit,
    marked: c.more,
    reach: ask.open ? reachDay(c.before, spans, limit) : null,
  };
}

/** Over the limit with this record; an open one only when he had it all already. */
const over = (m: Man): boolean => (m.total === null ? m.had >= m.limit : m.total > m.limit);

function oneLine(s: AppState, m: Man, kind: AwayKind): { text: string; warn: boolean } {
  const word = AWAY_WORD[kind];
  if (m.total === null) {
    if (m.had >= m.limit) return { text: `⚠ ${word}: έχει ήδη ${m.had} μέρες, όριο ${m.limit}.`, warn: true };
    const at = m.reach ? ` Φτάνει τις ${m.limit} την ${dow(m.reach)} ${dm(m.reach)}.` : '';
    return { text: `${word}: ${m.had} από ${m.limit} μέρες.${at}`, warn: false };
  }
  if (m.total > m.limit) return { text: `⚠ Με αυτή φτάνει ${m.total} μέρες. ${lawWords(s, kind)}`, warn: true };
  return { text: `${word}: ${m.had} από ${m.limit} μέρες, με αυτή ${m.total}.`, warn: false };
}

/** Up to 5 names, then «και N ακόμα». */
const nameList = (names: string[]): string =>
  names.length > 5 ? names.slice(0, 5).join(', ') + ' και ' + (names.length - 5) + ' ακόμα' : names.join(', ');

/**
 * The view of the line.
 * @param state - the state without the record the window corrects
 * @param ask - what is about to be written
 * @param today - ISODate, local app time
 * @returns no lines when nothing is to say (no conscript, no limit, no man over it)
 */
export function awayView(state: AppState, ask: AwayAsk, today: ISODate): AwayView {
  const men = ask.pids.flatMap((pid) => manOf(state, pid, ask, today) ?? []);
  if (!men.length) return { lines: [], tick: null };
  const passing = men.filter(over);
  const lines =
    ask.pids.length === 1
      ? [oneLine(state, men[0], ask.kind)]
      : passing.length
        ? [
            {
              text: `⚠ ${AWAY_WORD[ask.kind]}: με αυτή περνούν το όριο: ${nameList(passing.map((m) => m.name))}. ${lawWords(state, ask.kind)}`,
              warn: true,
            },
          ]
        : [];
  const { aps, apsMore } = awayLimitsOf(state.settings);
  const past = men.some((m) => !m.marked && (m.total ?? m.had) > (aps ?? Infinity));
  const tick =
    ask.kind === 'aps' && aps !== null && apsMore !== null && apsMore > aps && (ask.more || past)
      ? 'Υπάρχει απόφαση για ' + (apsMore - aps) + ' μέρες ακόμα'
      : null;
  return { lines, tick };
}
