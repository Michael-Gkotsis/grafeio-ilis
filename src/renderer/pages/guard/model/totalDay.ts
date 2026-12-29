// The duties of a day of several offices, or of one office below, as the read-only «Υπηρεσίες» shows them.
//
// Purpose: `officeDuties` (each office's seats and cadre duties), `dutyTotals`, `officeCells` (the lines of the table) and
//   `seatCounts` (the numbers of the office buttons).
// Does NOT: place anybody or read the joined settings for seats: each office is counted by its OWN services
//   (`postsOn(home, day)`, the function the normal screen uses for «N κενές»).
// Owner layer: renderer/pages/guard (pure). Why: a number here must equal what the office shows on its own screen.
// Covering test: test/office-guard-outs.test.ts.
import { memberName } from '../../../../core/cadre/cadreDay';
import { dutyCfgOf } from '../../../../core/cadre/dutyCfg';
import { officeFinder } from '../../../../core/org';
import { officesOf, type OfficeState } from '../../../../core/outs/homeStates';
import type { ISODate } from '../../../../shared/dates';
import { blocksOf, type AppState, type Person, type Post } from '../../../../shared/domain';
import { blockOn } from '../../../../core/model/settingsAccess';
import { postsOn, seatMap } from '../../../../shared/rules';
import type { CountOffices } from '../../../widgets/office-row';
import type { OfficeValues } from '../../../widgets/office-table';

/** One row: a seat of a service, or one cadre duty of the day. */
export interface DutyRow {
  key: string;
  service: string;
  seat: string;
  hours: string;
  /** The holder of a seat; missing on an empty seat and on a cadre duty. */
  person?: Person;
  /** A cadre duty of the schedule: not a seat, never counted in «Θέσεις». */
  cadre?: { id: string; name: string };
  empty: boolean;
}

export interface OfficeDuties {
  id: string;
  name: string;
  /** False: the office never filled a seat (the rule of «Σήμερα», today/model/dutiesKept.ts): no numbers, «—». */
  kept: boolean;
  seats: number;
  filled: number;
  rows: DutyRow[];
}

const hoursOf = (x: Post) => (x.slots?.length ? x.slots.join(' · ') : (x.hours ?? ''));

function seatRows(s: AppState, date: ISODate, people: Map<number, Person>): DutyRow[] {
  const posts = postsOn(s.settings, date);
  const held = s.guards[date] ?? {};
  return (blocksOf(s.settings) || s.settings.blocks)
    .filter((b) => !b.hidden && blockOn(b, date))
    .flatMap((b) =>
      posts
        .filter((x) => x.block === b.id)
        .map((x) => {
          const pid = held[x.k];
          return {
            key: x.k,
            service: b.name,
            seat: x.short,
            hours: hoursOf(x),
            person: pid ? people.get(pid) : undefined,
            empty: !pid,
          };
        }),
    );
}

/** The cadre duties of the day for each office; a duty that is also a «Μόνο στελέχη» seat (`via`) is in the seats. */
function cadreRows(all: AppState, date: ISODate): (id: string) => DutyRow[] {
  const day = (all.cadreDuties ?? []).filter((d) => d.date === date && !d.via);
  if (!day.length) return () => [];
  const names = new Map(dutyCfgOf(all.settings).groups.flatMap((g) => g.services.map((v) => [v.id, v.name])));
  const members = new Map((all.cadreList ?? []).map((c) => [c.id, c]));
  const find = all.joined && officeFinder(all.joined);
  return (id) =>
    day
      .filter((d) => !find || find.ofCid(d.cid) === id)
      .flatMap((d) => {
        const c = members.get(d.cid);
        return c
          ? [
              {
                key: d.id,
                service: names.get(d.svc) ?? '',
                seat: '',
                hours: '',
                cadre: { id: c.id, name: memberName(c) },
                empty: false,
              },
            ]
          : [];
      });
}

/**
 * @param all - the joined state of a total, or the state of one office below
 * @returns one entry per office, in the order of the office buttons
 */
export function officeDuties(all: AppState, date: ISODate): OfficeDuties[] {
  const people = seatMap(all);
  const cadre = cadreRows(all, date);
  const offices = officesOf(all);
  const total = !!all.joined;
  return offices.map((o) => {
    const kept = keeps(o, total);
    const rows = kept ? seatRows(o.state, date, people) : [];
    const filled = rows.filter((r) => !r.empty).length;
    return { id: o.id, name: o.name, kept, seats: rows.length, filled, rows: rows.concat(cadre(o.id)) };
  });
}

/** One office below is read as it shows itself; in a total an office with no duty ever is «—», not N empty seats. */
const keeps = (o: OfficeState, total: boolean): boolean =>
  !total || Object.values(o.state.guards).some((day) => Object.values(day).some(Boolean));

export const dutyTotals = (list: OfficeDuties[]) => {
  const seats = list.reduce((n, o) => n + o.seats, 0);
  const filled = list.reduce((n, o) => n + o.filled, 0);
  return { seats, filled, empty: seats - filled };
};

/** The lines of the table: Θέσεις, Συμπληρωμένες, Κενές. */
export const officeCells = (list: OfficeDuties[]): OfficeValues =>
  new Map(list.map((o) => [o.id, o.kept ? [o.seats, o.filled, o.seats - o.filled] : ['—', '—', '—']]));

/** The office buttons: the filled seats of the day. */
export const seatCounts =
  (date: ISODate): CountOffices =>
  (s) =>
    new Map(
      officesOf(s).map((o) => {
        const held = o.state.guards[date] ?? {};
        return [o.id, postsOn(o.state.settings, date).filter((x) => held[x.k]).length];
      }),
    );
