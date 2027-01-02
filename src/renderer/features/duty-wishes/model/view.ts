// The rows and the words of the windows «Επιθυμίες για υπηρεσία» and «Όχι μαζί».
//
// Purpose: `wishRows` / `apartRows` (from today on, and the ended ones), `wishCounts` for the menu, `ownSoldiers` and the
//   reason «Πρόσθεσε» is closed.
// Does NOT: draw (ui/) or apply a wish (core/duty/wishes.ts).
// Owner layer: renderer/features/duty-wishes. Why: the soldiers of an office below are written by their own office.
// Covering test: test/wishes-windows.test.ts.
import { belowIndex } from '../../../../core/org';
import { wishSpan } from '../../../../core/duty/wishes';
import type { ISODate } from '../../../../shared/dates';
import { dm } from '../../../../shared/dates';
import { type AppState, type Person, shortName } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';

/** The soldiers the windows offer: the unit's own, in the strength. */
export const ownSoldiers = (s: AppState): Person[] =>
  s.people.filter((p) => p.active && !p.cid && belowIndex(p.id) === null);

const nameOf = (s: AppState, pid: number): string => {
  const p = s.people.find((x) => x.id === pid);
  return p ? rankTxt(p) + ' ' + shortName(p) : '?';
};

/** One line of a window. */
export interface WishRow {
  id: string;
  who: string;
  /** Wish: the days. Pair: «Ίδια υπηρεσία» / «Ίδια μέρα». */
  what: string;
  /** Wish: «Όχι υπηρεσία» / «Θέλει υπηρεσία». Pair: «ως 31/01» or «». */
  more: string;
  text: string;
}
/** The lines that hold from today on, and the ended ones. */
export interface WishLists {
  live: WishRow[];
  ended: WishRow[];
}

const split = <T>(list: T[], isLive: (x: T) => boolean, row: (x: T) => WishRow): WishLists => ({
  live: list.filter(isLive).map(row),
  ended: list.filter((x) => !isLive(x)).map(row),
});

/** The wishes by first day. */
export const wishRows = (s: AppState, today: ISODate): WishLists =>
  split(
    [...(s.wishes || [])].sort((a, b) => a.from.localeCompare(b.from)),
    (w) => w.to >= today,
    (w) => ({
      id: w.id,
      who: nameOf(s, w.pid),
      what: wishSpan(w.from, w.to),
      more: w.want === 'no' ? 'Όχι υπηρεσία' : 'Θέλει υπηρεσία',
      text: w.text || '',
    }),
  );

/** The pairs in the order they were written. */
export const apartRows = (s: AppState, today: ISODate): WishLists =>
  split(
    s.apart || [],
    (a) => !a.to || a.to >= today,
    (a) => ({
      id: a.id,
      who: nameOf(s, a.a) + ' και ' + nameOf(s, a.b),
      what: a.how === 'svc' ? 'Ίδια υπηρεσία' : 'Ίδια μέρα',
      more: a.to ? 'ως ' + dm(a.to) : '',
      text: a.text || '',
    }),
  );

/** The small numbers of the menu: how many hold from today on; undefined = none. */
export const wishCounts = (s: AppState, today: ISODate): { wishes?: number; apart?: number } => ({
  wishes: s.wishes?.filter((w) => w.to >= today).length || undefined,
  apart: s.apart?.filter((a) => !a.to || a.to >= today).length || undefined,
});

/** Why «Πρόσθεσε» of a wish is closed; '' = it may be pressed. */
export function wishMiss(pid: number | null, from: ISODate, to: ISODate): string {
  if (pid === null) return 'Διάλεξε στρατιώτη';
  return to < from ? 'Το «Έως» είναι πριν από το «Από»' : '';
}

/** Why «Πρόσθεσε» of a pair is closed; '' = it may be pressed. */
export function apartMiss(a: number | null, b: number | null): string {
  if (a === null || b === null) return 'Διάλεξε δύο στρατιώτες';
  return a === b ? 'Διάλεξε δύο διαφορετικούς στρατιώτες' : '';
}
