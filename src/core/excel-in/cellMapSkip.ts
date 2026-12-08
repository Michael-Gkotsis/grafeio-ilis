// Template map: the seats of the day that the user said are not on the form, but have a person (P-151).
//
// Purpose: `skippedOnDay` = the services whose seats are in `CellMap.skip` («Δεν μπαίνουν σε αυτό το έντυπο») and have a
//   person on a day and are not in `skipSeen` (the user said «Σωστό, δεν μπαίνουν ποτέ»); `skipWarning` / `skipCountOf` = the warning of the export and the number the preview shows; `skippedAhead`
//   = the same seats with people on some day from a day on, for the map screen («Βάλ' τες στο έντυπο»).
// Does NOT: read a file, write a cell, or change the map: the answer «not on this form» stays until the user changes it.
// Owner layer: core/excel-in (pure).
// Why: the answer was given on a day the service did not run. From the day it runs the paper had 16 of 21 seats and the
//   app said «Πλήρης» (sim P-151). A seat that got a name cell leaves the list (`liveSkip`), so only real gaps count.
// Covering test: test/cell-map-skip.test.ts.
import { seatMap } from '../duty/indexes';
import { upper } from '../lib/text';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { seatsWithoutCell } from './cellMap';
import type { CellMap } from './cellMapTypes';
import { liveSkip, mapServices, phasePosts, type SvcOpt } from './cellMapEdit';

/** A service with seats the map does not show. `days` = on how many days (only for `skippedAhead`). */
export interface SkipSvc {
  /** `SvcOpt.value` of the service. */
  value: string;
  label: string;
  seats: { k: string; label: string }[];
  days?: number;
}

/** The words that tell the preview and the export result that this warning is the one of the seats not on the paper. */
const MARK = ' δεν είναι στο χαρτί: ';

/** The seats of `svcs` that the user said are not on the form (`skip`) and that have a person (`has` = on how many days). */
function skipped(svcs: SvcOpt[], skip: string[], has: (k: string) => number): SkipSvc[] {
  const off = new Set(skip);
  if (!off.size) return [];
  return svcs.flatMap((svc): SkipSvc[] => {
    const seats = svc.seats.filter((seat) => off.has(seat.k) && has(seat.k) > 0);
    const days = Math.max(0, ...seats.map((seat) => has(seat.k)));
    return seats.length ? [{ ...svc, seats, days }] : [];
  });
}

/**
 * The services with seats «not on this form» that have a person on day `d`.
 * @param s the state the form shows (for services: already the state of the day, `stateOn`; a duty out of its days has no seat)
 */
export function skippedOnDay(s: AppState, d: ISODate, map: CellMap): SkipSvc[] {
  if (map.kind !== 'services') return [];
  const people = seatMap(s);
  const seats = s.guards[d] || {};
  const has = (k: string): number => (seats[k] != null && people.has(seats[k] as number) ? 1 : 0);
  const seen = new Set(map.skipSeen || []);
  const open = liveSkip(map.skip || [], map.slots).filter((k) => !seen.has(k));
  return skipped(mapServices(s, map.phase || s.settings.phase), open, has);
}

/**
 * The seats of `svcs` in `skip` (the draft's live answers) with a person on some day from `from` on (the days the guards
 * have). `days` = the most days one seat has.
 * @param from the first day that counts (today)
 * @param seen seats the user confirmed are never on the form (`skipSeen`): they are not listed
 */
export function skippedAhead(
  s: AppState,
  from: ISODate,
  svcs: SvcOpt[],
  skip: string[],
  seen: string[] = [],
): SkipSvc[] {
  const people = seatMap(s);
  const days = Object.keys(s.guards).filter((d) => d >= from);
  const count = (k: string): number =>
    days.filter((d) => {
      const id = s.guards[d]?.[k];
      return id != null && people.has(id as number);
    }).length;
  return skipped(
    svcs,
    skip.filter((k) => !seen.includes(k)),
    count,
  );
}

/** How many seats a list of services holds. */
export const skipSeats = (list: SkipSvc[]): number => list.reduce((sum, svc) => sum + svc.seats.length, 0);

/** «Μαγειρεία 1» in the service «Μαγειρεία» is «1»; a label with another beginning stays as it is. */
function seatWord(svc: SkipSvc, label: string): string {
  if (label === svc.label) return '';
  return (label.startsWith(svc.label + ' ') ? label.slice(svc.label.length + 1) : label).trim();
}

/**
 * The warning of the export: «5 θέσεις της μέρας δεν είναι στο χαρτί: Μαγειρεία 1, 2, 3, 4, 5. Στον χάρτη είπες «Δεν μπαίνουν
 * σε αυτό το έντυπο». Άνοιξε τον χάρτη για να τις βάλεις ή για να πεις ότι δεν μπαίνουν ποτέ.»; «1 θέση της μέρας …» for one.
 * @returns '' when no seat of the day is missing
 */
export function skipWarning(list: SkipSvc[]): string {
  const n = skipSeats(list);
  if (!n) return '';
  const names = list.map((svc) => {
    const seats = svc.seats.map((seat) => seatWord(svc, seat.label)).filter(Boolean);
    return svc.label + (seats.length ? ' ' + seats.join(', ') : '');
  });
  return (
    (n === 1 ? '1 θέση της μέρας' : n + ' θέσεις της μέρας') +
    MARK +
    names.join('; ') +
    '. Στον χάρτη είπες «Δεν μπαίνουν σε αυτό το έντυπο». Άνοιξε τον χάρτη για να τις βάλεις ή για να πεις ότι δεν μπαίνουν ποτέ.'
  );
}

/** The words that tell the preview and the export result that this warning is the one of names with no cell (P-199). */
const MARK_NAMES = ' στο έντυπο της μονάδας: ';

/**
 * The seats of the day that have a person but no cell for the name in the map, as ONE warning: «2 ονόματα δεν μπαίνουν
 * στο έντυπο της μονάδας: Πύλη 1ος ΓΑΛΑΝΗΣ Λ., Πύλη 2ος ΖΑΧΟΣ Π.. …». The seats the user said are not on the form (`skip`)
 * are not here: `skipWarning` says them.
 * @param s the state the form shows (for services: already the state of the day, `stateOn`)
 * @returns '' when every person of the day has a cell
 */
export function unplacedWarning(s: AppState, d: ISODate, map: CellMap): string {
  const posts = phasePosts(s, map.phase || s.settings.phase);
  const keys = seatsWithoutCell(
    s,
    d,
    map,
    posts.map((post) => post.k),
  );
  if (!keys.length) return '';
  const people = seatMap(s);
  const names = keys.map((k) => {
    const person = people.get((s.guards[d] || {})[k] as number);
    const who = person ? upper(person.last + (person.first ? ' ' + person.first.slice(0, 1) + '.' : '')) : '';
    return (posts.find((post) => post.k === k)?.label || k) + (who ? ' ' + who : '');
  });
  const n = keys.length;
  return (
    (n === 1 ? '1 όνομα δεν μπαίνει' : n + ' ονόματα δεν μπαίνουν') +
    MARK_NAMES +
    names.join(', ') +
    (n === 1
      ? '. Η θέση δεν έχει κελί στο πρότυπο: το άτομό της δεν γράφτηκε. Άνοιξε τον χάρτη για να τη βάλεις.'
      : '. Οι θέσεις δεν έχουν κελί στο πρότυπο: τα άτομά τους δεν γράφτηκαν. Άνοιξε τον χάρτη για να τις βάλεις.')
  );
}

/** How many seats the warnings of a preview or an export say are not on the paper (0 = none). */
export function skipCountOf(warnings: string[]): number {
  const line = warnings.find((w) => w.includes(MARK));
  const m = line ? /^(\d+) θέσ/.exec(line) : null;
  return m ? Number(m[1]) : 0;
}

/** How many names the warnings say have no cell in the map (0 = none): the number of `unplacedWarning`. */
export function unplacedCountOf(warnings: string[]): number {
  const line = warnings.find((w) => w.includes(MARK_NAMES));
  const m = line ? /^(\d+) (?:όνομα|ονόματα)/.exec(line) : null;
  return m ? Number(m[1]) : 0;
}
