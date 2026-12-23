// The limits of the law as «Λήξεις» candidates: απόσπαση, διάθεση and absence.
//
// Purpose: `awayEnds` = a row on the day a conscript reaches the limit of his αποσπάσεις or διαθέσεις while he stays away
//   after it, or a late row when he passed it; `absenceEnds` = the day an absence reaches the limit.
// Does NOT: count the days (core/statuses/awayDays.ts, absenceLimit.ts), change a status, group rows or sort (ends.ts).
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: ΦΕΚ proposals 12 and 13 (Michael 23/12). When the record ends on or before the limit, the normal end row is enough:
//   never two rows for one thing.
// Covering tests: test/away-days.test.ts, test/absence-limit.test.ts.
import { addDays, dm, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { absenceOn } from '../statuses/absenceLimit';
import {
  AWAY_KINDS,
  AWAY_WORD,
  awayApplies,
  awayCountOf,
  awayLimitOf,
  awayUsed,
  reachDay,
  type AwayKind,
  type AwaySpan,
} from '../statuses/awayDays';
import { soldierWho, type EndCand } from './endsSources';

/** Days before the limit that the row shows, by kind (the user's number for the item wins). */
const WARN: Record<AwayKind, number> = { aps: 7, dia: 5 };

const covers = (x: AwaySpan, d: ISODate): boolean => x.from <= d && (!!x.open || x.to >= d);

/** The spans up to and with `today`. */
const toToday = (list: readonly AwaySpan[], today: ISODate): AwaySpan[] =>
  list.filter((x) => x.from <= today).map((x) => ({ from: x.from, to: x.open || x.to > today ? today : x.to }));

/** The row of one kind for one man, or nothing. */
function awayRow(state: AppState, p: Person, kind: AwayKind, today: ISODate, last: ISODate): EndCand[] {
  const c = awayCountOf(state, p, kind);
  if (!c.records.length) return [];
  const limit = awayLimitOf(state, kind, c.more);
  if (limit === null) return [];
  const reach = reachDay(c.before, c.records, limit);
  const now = c.records.find((x) => covers(x, today));
  const used = awayUsed(c.before, toToday(c.records, today), today);
  const late = !!now && used > limit;
  let st: Status | undefined = now;
  if (!late) {
    if (!reach || reach < today || reach > last) return [];
    st = c.records.find((x) => covers(x, addDays(reach, 1)));
  }
  if (!st) return [];
  const word = AWAY_WORD[kind];
  return [
    {
      day: reach || st.from,
      kind: 'move',
      item: st.kind?.trim() || word,
      what: late ? `${word} · ${used} μέρες, όριο ${limit}` : `${word} · ${limit} από ${limit} μέρες`,
      who: soldierWho(p),
      ref: { t: 'away', pid: p.id, id: st.id, now: covers(st, today) },
      warn: WARN[kind],
      plain: true,
      ...(late ? { late: true } : {}),
    },
  ];
}

/** The people with a status of one of these types: the others are not asked. */
const pidsOf = (statuses: readonly Status[], types: readonly Status['type'][]): Set<number> =>
  new Set(statuses.filter((x) => types.includes(x.type)).map((x) => x.pid));

/**
 * The limits of the αποσπάσεις and διαθέσεις of the conscripts up to `last`.
 * @param state - the app state
 * @param pm - people by id
 * @param today - ISODate, local app time
 * @param last - the last day to look at
 */
export function awayEnds(state: AppState, pm: ReadonlyMap<number, Person>, today: ISODate, last: ISODate): EndCand[] {
  return [...pidsOf(state.statuses, ['APS'])].flatMap((pid) => {
    const p = pm.get(pid);
    if (!p?.active || !awayApplies(p, state)) return [];
    return AWAY_KINDS.flatMap((kind) => awayRow(state, p, kind, today, last));
  });
}

/**
 * The limits of the absences in force today, up to `last`; a passed one is a late row.
 * @param state - the app state
 * @param pm - people by id
 * @param today - ISODate, local app time
 * @param last - the last day to look at
 */
export function absenceEnds(
  state: AppState,
  pm: ReadonlyMap<number, Person>,
  today: ISODate,
  last: ISODate,
): EndCand[] {
  return [...pidsOf(state.statuses, ['AGN', 'ADK'])].flatMap((pid): EndCand[] => {
    const p = pm.get(pid);
    const a = p && absenceOn(state, p, today);
    if (!p || !a || a.day > last) return [];
    const late = a.day < today;
    return [
      {
        day: a.day,
        kind: 'absence',
        item: '',
        what: late
          ? `Απουσία · ${a.dayNo}η μέρα, το όριο ήταν ${dm(a.day)}`
          : `Απουσία · ${a.limit}η μέρα, όριο του νόμου`,
        who: soldierWho(p),
        ref: { t: 'absence', pid: p.id },
        plain: true,
        ...(late ? { late: true } : {}),
      },
    ];
  });
}
