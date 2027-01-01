// Pure rules of the «Κινήσεις» tab: the order of the lines, the band rows between them and the «Εκτός για» words.
// Purpose: `moveItems` (what the virtual list draws), `outFor` (how long a weapon is out), `bandDay`.
// Does NOT: read the store, render or decide which moves are shown (core/weapons/weaponView.ts does).
// Owner layer: renderer/pages/weapons. Why: new look, step 2: «Εκτός τώρα» is grouped by reason, «Όλες» by day.
// Covering test: test/weapons-moves-look.test.ts.
import { addDays, dm, dmy, dow, parseD, type ISODate } from '../../../../shared/dates';
import type { WeaponMove } from '../../../../shared/domain';
import { AUTO_KEY, isAuto } from '../../../../shared/weapons';
import { moveKey } from '../../../../shared/weaponView';

/** A band row between the moves: a reason (in «Εκτός τώρα») or a day (in «Όλες»). */
export interface MoveBand {
  kind: 'band';
  key: string;
  title: string;
  sub: string;
  /** The hand moves of the group that «Είσοδος όλων» brings in; empty = no button. */
  ids: string[];
}
/** One line of the list. */
export type MoveItem = MoveBand | { kind: 'move'; m: WeaponMove };

/** Is the reason a repair (it may stay out for days with no fault)? */
export const isRepair = (reason: string) => reason.includes('ΕΠΙΣΚΕΥ');

const stamp = (m: WeaponMove) => m.outDay + m.outTime;
const oneOrMany = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

/** «09:10» when the day is today, else «30/12 10:20» (with the year when it is another one). */
export const moveWhen = (day: ISODate, time: string, today: ISODate) =>
  day === today ? time : (day.slice(0, 4) === today.slice(0, 4) ? dm(day) : dmy(day)) + ' ' + time;

/** The words of the band of one reason. */
function reasonBand(key: string, list: WeaponMove[], today: ISODate, guard: boolean): MoveBand {
  if (key === AUTO_KEY)
    return {
      kind: 'band',
      key,
      title: guard ? 'ΥΠΗΡΕΣΙΑ' : 'ΑΥΤΟΜΑΤΕΣ',
      sub:
        oneOrMany(list.length, 'όπλο', 'όπλα') +
        (list.length === 1 ? ', μπαίνει μόνο του ' : ', μπαίνουν μόνα τους ') +
        (guard ? 'στο τέλος του νούμερου' : 'στην ώρα τους'),
      ids: [],
    };
  const first = list[0];
  const ids = list.filter((m) => !m.inDay).map((m) => m.id);
  return {
    kind: 'band',
    key,
    title: key,
    sub: oneOrMany(list.length, 'όπλο', 'όπλα') + ' από ' + moveWhen(first.outDay, first.outTime, today),
    // one weapon in repair has its own button on the row
    ids: isRepair(key) && ids.length < 2 ? [] : ids,
  };
}

/** «Εκτός τώρα»: repair first, then the hand reasons by their oldest exit, the armed duties last. */
function byReason(rows: WeaponMove[], today: ISODate, guard: boolean): MoveItem[] {
  const groups = rows.reduce((acc, m) => {
    const k = moveKey(m);
    const l = acc.get(k);
    if (l) l.push(m);
    else acc.set(k, [m]);
    return acc;
  }, new Map<string, WeaponMove[]>());
  const sorted = [...groups].map(
    ([k, l]) =>
      [k, [...l].sort((a, b) => stamp(a).localeCompare(stamp(b)) || a.weapon.localeCompare(b.weapon))] as const,
  );
  const rank = (k: string) => (k === AUTO_KEY ? 2 : isRepair(k) ? 0 : 1);
  sorted.sort(([a, la], [b, lb]) => rank(a) - rank(b) || stamp(la[0]).localeCompare(stamp(lb[0])));
  return sorted.flatMap(([k, l]) => [reasonBand(k, l, today, guard), ...l.map((m): MoveItem => ({ kind: 'move', m }))]);
}

/** «Σήμερα», «Χθες» or «Τρί 29/12» (with the year when it is another one). */
export function bandDay(day: ISODate, today: ISODate): string {
  if (day === today) return 'Σήμερα';
  if (day === addDays(today, -1)) return 'Χθες';
  return dow(day) + ' ' + (day.slice(0, 4) === today.slice(0, 4) ? dm(day) : dmy(day));
}

/** A band before the first move of each day; `rows` are newest first. */
function byDay(rows: WeaponMove[], today: ISODate): MoveItem[] {
  const count = rows.reduce((acc, m) => acc.set(m.outDay, (acc.get(m.outDay) || 0) + 1), new Map<string, number>());
  return rows.flatMap((m, i): MoveItem[] => {
    const line: MoveItem = { kind: 'move', m };
    if (i > 0 && rows[i - 1].outDay === m.outDay) return [line];
    const sub = oneOrMany(count.get(m.outDay)!, 'κίνηση', 'κινήσεις');
    return [{ kind: 'band', key: 'd' + m.outDay + ':' + i, title: bandDay(m.outDay, today), sub, ids: [] }, line];
  });
}

/**
 * The lines of the list.
 * @param rows - the moves to show, newest first
 * @param guard - «Υπηρεσίες» is open: the automatic band may name the duties
 */
export function moveItems(view: string, rows: WeaponMove[], today: ISODate, guard: boolean): MoveItem[] {
  if (view === 'open') return byReason(rows, today, guard);
  if (view === 'all') return byDay(rows, today);
  return rows.map((m) => ({ kind: 'move', m }));
}

/** The moves in the order they are drawn (the order of ticks and of shift-click). */
export const itemMoves = (items: MoveItem[]): WeaponMove[] => items.flatMap((x) => (x.kind === 'move' ? [x.m] : []));

const mins = (hm: string) => +hm.slice(0, 2) * 60 + +hm.slice(3, 5);

/** The «Εκτός για» cell: its words and whether they are red. */
export interface OutFor {
  text: string;
  bad: boolean;
}
/**
 * How long the weapon of an open move is out: «5 ώρες 22′» today, else whole days; an armed duty says until when
 * («ως 13:15»). Red from 2 days on, only for a hand move that is not a repair.
 * @param now - `ΩΩ:ΛΛ` of today
 */
export function outFor(m: WeaponMove, today: ISODate, now: string): OutFor {
  if (isAuto(m)) return { text: 'ως ' + moveWhen(m.inDay!, m.inTime || '', today), bad: false };
  if (m.outDay < today) {
    const days = Math.round((parseD(today).getTime() - parseD(m.outDay).getTime()) / 86400000);
    return { text: oneOrMany(days, 'μέρα', 'μέρες'), bad: days >= 2 && !isRepair(m.reason) };
  }
  const t = mins(now) - mins(m.outTime);
  if (m.outDay > today || t < 0) return { text: '—', bad: false };
  const h = Math.floor(t / 60);
  const rest = t % 60;
  if (!h) return { text: rest + '′', bad: false };
  return { text: oneOrMany(h, 'ώρα', 'ώρες') + (rest ? ' ' + rest + '′' : ''), bad: false };
}
