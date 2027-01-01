// The people a seat cell of the template map can take: a soldier of a service seat or a cadre member on a cadre duty.
//
// Purpose: `personPart` / `cadrePart` (what a seat part writes of a soldier or of a cadre member), `cdKey` / `cdOf` (the
//   seat key `cd:<serviceId>` of a cadre duty) and `cadreOn` (the cadre member who has that duty on a day).
// Does NOT: read a map, find the cells of a form or decide which seats need a cell: a `cd:` cell is never part of the
//   save gate (`seatsWithoutCell`, `mapCheck`) and never a seat of the phase.
// Owner layer: core/excel-in (pure).
// Why: a unit's own form has a cell for the officer or the NCO of the day (ΑΥΔΜ, ΕΕΑΣ), who is not on a soldier's
//   post but on the schedule of the cadre (`state.cadreDuties`). The weapon number and the other parts next to a seat
//   were missing too, so an old value of an earlier day stayed on the paper: an empty value empties the cell.
// Covering test: test/cell-map-sources.test.ts.
import type { ISODate } from '../lib/dates';
import { orderedCadre } from '../cadre/cadre';
import { dutyCfgOf } from '../cadre/dutyCfg';
import type { Cadre } from '../model/cadreRecord';
import { fullName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import type { SeatPart } from './cellMapTypes';

const PREFIX = 'cd:';

/** The seat key of the cadre duty `serviceId` (an id of `settings.cadreDuty`). */
export const cdKey = (serviceId: string): string => PREFIX + serviceId;

/** The service id of a `cd:<serviceId>` seat key, or null for the key of a soldier's seat. */
export const cdOf = (k: string): string | null =>
  k.startsWith(PREFIX) && k.length > PREFIX.length ? k.slice(PREFIX.length) : null;

/** Rank, the specialty in parentheses and the name, the way the app writes a soldier («ΣΤΡ (ΤΘ) ΜΟΥΡΤΟΣ ΦΙΛΙΠΠΟΣ»). */
const withSpec = (rank: string, spec: string | undefined, name: string): string =>
  [rank, spec ? '(' + spec + ')' : '', name].filter(Boolean).join(' ');

/** What a seat part writes of a soldier. '' = he has no such data: the cell goes out empty. */
export function personPart(person: Person, part: SeatPart): string {
  const rank = rankTxt(person);
  switch (part) {
    case 'own':
      return '';
    case 'who':
      return (rank + ' ' + fullName(person)).trim();
    case 'name':
      return fullName(person);
    case 'last':
      return person.last;
    case 'first':
      return person.first;
    case 'rank':
      return rank;
    case 'whoSpec':
      return withSpec(rank, person.spec, fullName(person));
    case 'wpn':
      return person.weapon || '';
    case 'spec':
      return person.spec || '';
    case 'phone':
      return person.phone || '';
    case 'asm':
      return person.asm || '';
    case 'si':
      return person.si || '';
    case 'bed':
    case 'locker':
      return ''; // from the κάτοψη, cellMapBeds.ts
    default:
      return person.father || '';
  }
}

/** What a seat part writes of a cadre member. The data a cadre record does not have (ΑΣΜ, Σ.Ι., father) is ''. */
export function cadrePart(c: Cadre, part: SeatPart): string {
  const rank = rankTxt(c);
  const name = [c.last, c.first].filter(Boolean).join(' ');
  switch (part) {
    case 'own':
      return '';
    case 'who':
      return (rank + ' ' + name).trim();
    case 'name':
      return name;
    case 'last':
      return c.last;
    case 'first':
      return c.first;
    case 'rank':
      return rank;
    case 'whoSpec':
      return withSpec(rank, c.spec, name);
    case 'wpn':
      return c.weapon || '';
    case 'spec':
      return c.spec || '';
    case 'phone':
      return c.phone || '';
    default:
      return '';
  }
}

/**
 * The cadre member who has the cadre duty `serviceId` on day `date`. Two members on one duty: the first in the order of
 * the cadre (`orderedCadre`: the order of the screens and the Excel). Nobody, or a duty the settings do not have any
 * more: undefined.
 */
export function cadreOn(
  s: Pick<AppState, 'cadreDuties' | 'cadreList'>,
  date: ISODate,
  serviceId: string,
): Cadre | undefined {
  const ids = new Set((s.cadreDuties || []).filter((x) => x.date === date && x.svc === serviceId).map((x) => x.cid));
  return ids.size ? orderedCadre(s.cadreList || []).find((c) => ids.has(c.id)) : undefined;
}

/** The cadre duties the screen offers for a `cd:` seat: the id and the name of every service of the settings. */
export const cadreServices = (settings: Pick<AppState['settings'], 'cadreDuty'>): { value: string; label: string }[] =>
  dutyCfgOf(settings).groups.flatMap((group) =>
    group.services.map((svc) => ({ value: cdKey(svc.id), label: svc.name })),
  );
