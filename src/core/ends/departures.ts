// «Φεύγει σήμερα»: who leaves the strength today and what each man still holds.
// Purpose: `departuresOn` lists the soldiers whose `out` move or `outOn` is the day and the cadre members whose `outOn` is the
//   day, each with the reason, the seats he holds from today on and the register items (weapons…) charged to him.
// Does NOT: write anything, decide what a screen shows, or list the ends of statuses (`endsOf`; it keeps those).
// Owner layer: core/ends (no fs, no Electron, no React). Why: M2 (Michael 17/12): a departure is not the end of a record, so
//   «Λήγει σήμερα» no longer mixes them in; the clerk must see what is still charged to the man.
// Covering test: test/gap-today-leaving.test.ts.
import { heldOf, itemsTxt } from '../assets/assets';
import type { ISODate } from '../lib/dates';
import { leaveImpact } from '../people/leaveGroup';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { pendingMoves } from '../people/unitMode';
import { cadreWho, soldierWho } from './endsSources';
import type { EndRef, EndRow, EndWho } from './types';

/** One man who leaves on the day. */
export interface Departure {
  who: EndWho;
  /** The reason: «ΜΕΤΑΘΕΣΗ · 2ος Λόχος», or '' when the record has none. */
  why: string;
  /** Seats he holds from the day on (soldiers only). */
  seats: number;
  /** Register items charged to him, as the words «G3A3 123456, …» (soldiers only); '' when none. */
  held: string;
  /** How many register items are charged to him. */
  heldCount: number;
}

/** True for the rows of `endsOf` that are a departure of the strength and not the end of a record. */
export const isDeparture = (r: Pick<EndRow, 'refs'>): boolean =>
  r.refs.length > 0 && r.refs.every((x: EndRef) => x.t === 'move' || x.t === 'cadreOut');

const reasonOf = (why: string | undefined, to: string | undefined): string =>
  [why, to].filter((x): x is string => !!x).join(' · ');

function soldierLeaving(s: AppState, day: ISODate): { p: Person; why: string; at: string }[] {
  const planned = pendingMoves(s.people, day).filter((x) => x.m.dir === 'out' && x.m.on === day);
  const fromMoves = planned
    .filter(({ p }, i) => p.active && planned.findIndex((x) => x.p.id === p.id) === i)
    .map(({ p, m }) => ({ p, why: reasonOf(m.why, m.where), at: m.at || '' }));
  const seen = new Set(fromMoves.map((x) => x.p.id));
  const own = s.people.flatMap((p) =>
    p.outOn === day && !seen.has(p.id) ? [{ p, why: reasonOf(p.outWhy, p.outTo), at: p.outAt || '' }] : [],
  );
  return [...fromMoves, ...own];
}

/**
 * Everybody who leaves the strength on `day`, soldiers first (by last name), then cadre.
 * @param day - the day (today)
 * @returns the departures; empty when nobody leaves
 */
export function departuresOn(s: AppState, day: ISODate): Departure[] {
  const soldiers = soldierLeaving(s, day)
    .sort((a, b) => a.p.last.localeCompare(b.p.last, 'el'))
    .map(({ p, why, at }): Departure => {
      const seats = leaveImpact(s, [p.id], day, at, day).seats.length;
      const held = heldOf(s, [p.id])[0]?.rows ?? [];
      return { who: soldierWho(p), why, seats, held: itemsTxt(held), heldCount: held.length };
    });
  const cadre = (s.cadreList || []).flatMap((c): Departure[] =>
    c.active && c.outOn === day
      ? [{ who: cadreWho(c), why: reasonOf(c.outWhy, c.outTo), seats: 0, held: '', heldCount: 0 }]
      : [],
  );
  return [...soldiers, ...cadre];
}

/** «2 θέσεις, G3A3 123456» or «τίποτα χρεωμένο»: what he still holds. */
export function holdsText(d: Departure): string {
  const parts = [
    ...(d.seats ? [d.seats === 1 ? '1 θέση υπηρεσίας' : d.seats + ' θέσεις υπηρεσίας'] : []),
    ...(d.heldCount ? [d.held] : []),
  ];
  return parts.length ? parts.join(', ') : 'τίποτα χρεωμένο';
}
