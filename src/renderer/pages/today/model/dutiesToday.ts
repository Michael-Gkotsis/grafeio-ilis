// The rows of the widget «Υπηρεσίες σήμερα»: the seats of today, the seats of the office above, the cadre services.
//
// Purpose: `dutiesToday` = one row for each seat of the day in the order of the services, then the duties the office above
//   gave (`aboveOn`), then the cadre schedule of the day; `empty` counts the seats and cadre services with nobody.
// Does NOT: fill a seat, judge a rule or write a name on a paper. It runs only when the widget is on the page.
// Owner layer: renderer/pages/today (pure). Why: the same posts (`postsOn`), names and «kept» rule as «Θέσεις» and the
//   jobs of «Σήμερα», so a number here equals the number there.
// Covering test: test/today-new-widgets.test.ts.
import { memberName } from '../../../../core/cadre/cadreDay';
import { dutyCfgOf } from '../../../../core/cadre/dutyCfg';
import { aboveOn, aboveText } from '../../../../core/duty/fromAbove';
import { seatName, twinShorts } from '../../../../core/duty/seatNames';
import type { ISODate } from '../../../../core/lib/dates';
import { blockOn } from '../../../../core/model/settingsAccess';
import { belowIndex, belowNames, officeLabelOf, withBelowNames, type PoolOffice } from '../../../../core/org';
import { cadreDutyGaps } from '../../../../shared/reminders';
import { blocksOf, type AppState, type Person, type Post } from '../../../../shared/domain';
import { activePeople, postsOn, seatMap } from '../../../../shared/rules';
import { cadreDutiesOpen, dutySeatsOpen } from '../../../shared/lib/todayWidgets';
import type { DutiesKept } from './dutiesKept';

/** One row. `person` (a seat or a duty from above) or `cadre` (a cadre duty) says who; neither = nobody. */
export interface TodayDutyRow {
  key: string;
  /** The seat code («Θ1α»), the short name of a cadre service, or '' for a duty from above. */
  code: string;
  /** The hours of a seat, or the line of a duty from above. */
  note: string;
  person?: Person;
  /** The name of `person` as the seat lines write it (the father's name only for namesakes). */
  name?: string;
  /** False: a man of an office below, whose card this office does not have. */
  card?: boolean;
  /** The office below he comes from. */
  office?: string;
  cadre?: { id: string; name: string };
  empty: boolean;
}

export interface TodayDuties {
  rows: TodayDutyRow[];
  empty: number;
}

// Why: a seat with two or more shifts is narrow as «14-16 · 22-00» (the seat line does the same).
const hoursOf = (x: Post): string => ((x.slots?.length ?? 0) > 1 ? x.hours.replace(/:00/g, '') : x.hours);

const emptyRow = (key: string, code: string, note: string): TodayDutyRow => ({ key, code, note, empty: true });

/** Who the names of the soldiers' rows come from, with the men of the offices below who hold a seat today. */
function namer(state: AppState, today: ISODate, pools: readonly PoolOffice[]) {
  const named = withBelowNames(state, pools, today);
  const below = [...belowNames(state, pools, today).values()];
  const people = seatMap(named);
  const twins = twinShorts(activePeople(state).concat(below));
  return (pid: number): Partial<TodayDutyRow> => {
    const person = people.get(pid);
    if (!person) return { name: '?' };
    const own = belowIndex(pid) === null;
    return { person, name: seatName(person, twins), card: own, office: own ? undefined : officeLabelOf(pools, pid) };
  };
}

function seatRows(state: AppState, today: ISODate, who: ReturnType<typeof namer>): TodayDutyRow[] {
  const posts = postsOn(state.settings, today);
  const held = state.guards[today] ?? {};
  return (blocksOf(state.settings) || state.settings.blocks)
    .filter((b) => !b.hidden && blockOn(b, today))
    .flatMap((b) =>
      posts
        .filter((x) => x.block === b.id)
        .map((x) => {
          const pid = held[x.k];
          const row = emptyRow(x.k, x.code || x.label, hoursOf(x));
          return pid ? { ...row, ...who(pid), empty: false } : row;
        }),
    );
}

const aboveRows = (state: AppState, today: ISODate, who: ReturnType<typeof namer>): TodayDutyRow[] =>
  aboveOn(state, today).map((e, i) => ({
    key: 'above' + i,
    code: '',
    note: aboveText(e),
    ...who(e.pid),
    empty: false,
  }));

/** @param seats - the soldiers' seats are listed too: then a duty of a «Μόνο στελέχη» seat (`via`) is already there */
function cadreRows(state: AppState, today: ISODate, seats: boolean, kept: boolean): TodayDutyRow[] {
  const duties = (state.cadreDuties ?? []).filter((d) => d.date === today && !(seats && d.via));
  const gaps = new Set(kept ? cadreDutyGaps(state, today).map((v) => v.id) : []);
  if (!duties.length && !gaps.size) return [];
  const members = new Map((state.cadreList ?? []).map((c) => [c.id, c]));
  const services = dutyCfgOf(state.settings).groups.flatMap((g) => g.services);
  return services.flatMap((v) => {
    const held = duties.filter((d) => d.svc === v.id);
    if (!held.length) return gaps.has(v.id) ? [emptyRow('c' + v.id, v.short, '')] : [];
    return held.flatMap((d): TodayDutyRow[] => {
      const c = members.get(d.cid);
      if (!c) return [];
      return [{ key: d.id, code: v.short, note: '', cadre: { id: c.id, name: memberName(c) }, empty: false }];
    });
  });
}

/**
 * The duties of one day.
 * @param keeps - an office above others that never filled a seat (or a cadre duty) of its own gets no empty ones
 * @param pools - the soldiers of the offices below who may sit on a seat of the unit
 */
export function dutiesToday(
  state: AppState,
  today: ISODate,
  keeps: DutiesKept,
  pools: readonly PoolOffice[] = [],
): TodayDuties {
  const st = state.settings;
  const seats = dutySeatsOpen(st);
  const who = seats ? namer(state, today, pools) : null;
  const rows = [
    ...(who && keeps.guard ? seatRows(state, today, who) : []),
    ...(who ? aboveRows(state, today, who) : []),
    ...(cadreDutiesOpen(st) ? cadreRows(state, today, seats && keeps.guard, keeps.cadre) : []),
  ];
  return { rows, empty: rows.filter((r) => r.empty).length };
}
