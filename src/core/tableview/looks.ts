// The numbers of a day that the catalogue of values tables does not have.
//
// Purpose: `freeSet` (present and no seat), `dutyMen`, `attachedSet`, `leaving`, `comingBack`, `awayOn`, `discharged`,
//   `missing`.
// Does NOT: count strength, prevented or away (those come from `metricsOf`, core/reports/metrics.ts).
// Owner layer: core/tableview (pure).
// Why: they answer «what happens this day» from the written absences, the discharge day and the planned moves.
// Covering test: test/tableview-run.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { Status } from '../model/status';
import { coversDay, TYPES } from '../model/status';
import { statusesOn } from '../duty/statuses';
import { live, noDutyOf } from '../people/kinds';
import { strengthOn } from '../duty/indexes';
import { dischargeDay } from '../leaves/discharge';
import { isUnit } from '../model/mode';
import type { DayCtx } from './ctx';
import { postsOn } from '../duty/posts';

const ids = (l: Person[]) => new Set(l.map((p) => p.id));
const minusSet = (a: Set<number>, b: Set<number>) => new Set([...a].filter((x) => !b.has(x)));

/** The soldiers of this office with a seat on the day (a man of another office on a seat does not count). */
export const dutyMen = (c: DayCtx): Set<number> =>
  c.once('dutyMen', () => new Set([...c.set('duty.people')].filter((id) => c.c.byId.has(id))));

/** A day after today that has seats and no soldier on any of them (a cadre name alone does not count): not made yet. */
export const unplanned = (c: DayCtx): boolean =>
  c.once('unplanned', () => {
    if (c.d <= c.c.when.today) return false;
    return postsOn(c.c.s.settings, c.d).length > 0 && c.set('duty.people').size === 0;
  });

const isExit = (x: Status): boolean => TYPES[x.type]?.cat === 'out';

/**
 * The soldiers with a statement of the day that allows no duty (ΕΥ and the like), as the duty rules read it. An exit is not
 * one: until the hour he goes out he is here, and the user can cancel his exit to put him on a seat; after it he is absent.
 */
const noDutyMen = (c: DayCtx, ids: Set<number>): Set<number> => {
  const { lists } = c.c.s.settings;
  const list = live(c.c.s);
  return new Set([...ids].filter((id) => statusesOn(list, id, c.d).some((x) => !isExit(x) && noDutyOf(x, lists))));
};

/** The present soldiers with no seat on the day and no statement that allows no duty. */
export const freeSet = (c: DayCtx): Set<number> =>
  c.once('free', () => {
    const free = minusSet(c.set('str.present'), dutyMen(c));
    return minusSet(free, noDutyMen(c, free));
  });

/** The soldiers of another unit who are with us («Αποσπασμένος» on their card). */
export const attachedSet = (c: DayCtx): Set<number> => ids(strengthOn(c.c.s, c.d).filter((p) => p.attached));

const covering = (list: Status[], d: ISODate, not: Status): boolean => list.some((x) => x !== not && coversDay(x, d));

/** The soldiers of the strength of the day with an absence that `test` picks. */
const withAbsence = (c: DayCtx, test: (a: Status, all: Status[]) => boolean): Set<number> =>
  ids(
    strengthOn(c.c.s, c.d).filter((p) => {
      const l = c.c.absences.get(p.id);
      return !!l && l.some((a) => test(a, l));
    }),
  );

/** Absences that start this day and do not continue another one. */
export const leaving = (c: DayCtx): Set<number> =>
  withAbsence(c, (a, all) => a.from === c.d && !covering(all, addDays(c.d, -1), a));
/** Absences whose last day is this day and that no other absence continues (records with no end do not count). */
export const comingBack = (c: DayCtx): Set<number> =>
  withAbsence(c, (a, all) => !a.open && a.to === c.d && !covering(all, addDays(c.d, 1), a));
/** A written absence covers the day. */
export const awayOn = (c: DayCtx): Set<number> => withAbsence(c, (a) => coversDay(a, c.d));

/** The planned move out of a man that is still to be done, if any. */
export const plannedOut = (p: Person) => (p.moves || []).find((m) => !m.done && m.dir === 'out');

/**
 * Is the man discharged or does he leave the strength on `d`? A planned move out wins; with none, the exact discharge day
 * (unit mode, as in «Λήξεις»); a man who already left is found by his leaving day.
 */
export function leavesOn(c: DayCtx, p: Person): boolean {
  if (!p.active) return p.outOn === c.d;
  const move = plannedOut(p);
  if (move) return move.on === c.d;
  return isUnit(c.c.s.settings) && dischargeDay(c.c.s, p)?.on === c.d;
}
/** The soldiers who are discharged or leave the strength on the day (see `leavesOn`). */
export const discharged = (c: DayCtx): Set<number> => ids(c.c.s.people.filter((p) => leavesOn(c, p)));

/** The fields a soldier can have empty. */
export type MissField = 'room' | 'weapon' | 'asm' | 'phone' | 'iban';
const EMPTY: Record<MissField, (p: Person) => boolean> = {
  room: (p) => p.room == null,
  weapon: (p) => !p.weapon?.trim(),
  asm: (p) => !p.asm?.trim(),
  phone: (p) => !p.phone?.trim(),
  iban: (p) => !p.iban?.trim(),
};
/** The soldiers of the day with the field empty (names only; no value of a field ever leaves). */
export const missing = (c: DayCtx, f: MissField): Set<number> => ids(strengthOn(c.c.s, c.d).filter(EMPTY[f]));
