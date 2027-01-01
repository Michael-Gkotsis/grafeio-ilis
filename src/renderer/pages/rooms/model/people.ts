// The people of «Θάλαμοι»: how one is named and where he sleeps, in words, and the lists to pick from.
//
// Purpose: `personName`, `bedName`, `manLine`, the lists «Χωρίς κρεβάτι» / «Χωρίς φοριαμό» and the groups of the search
//   of a bed and of a φοριαμός.
// Does NOT: change anything (acts.ts says which command a press runs).
// Owner layer: renderer/pages/rooms (pure). Why: the drawing, the side column and the overview say the same words.
// Covering test: test/rooms-people.test.ts.
import { dmy } from '../../../../core/lib/dates';
import { upperKey } from '../../../../core/lib/text';
import type { Cadre } from '../../../../core/model/cadreRecord';
import { type Person, fullName, shortName } from '../../../../core/model/person';
import type { RoomPlan, WhoRef } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { rankTxt } from '../../../../core/people/ranks';
import { whoName } from '../../../../core/rooms/places';
import { bedLevels, slotCode } from '../../../../core/rooms/pieces';
import { planName } from '../../../../core/rooms/plans';
import { roomIndex, type SlotAt } from '../../../../core/rooms/roomIndex';
import { placeWord } from './view';

/** One person in a list: the note is the quiet word at the right, `find` what the search reads. */
export interface PersonRow {
  who: WhoRef;
  name: string;
  note: string;
  find: string;
}
export interface PersonGroup {
  title: string;
  rows: PersonRow[];
}

/** A soldier or a cadre member by his ref. */
export const personOf = (s: Pick<AppState, 'people' | 'cadreList'>, who: WhoRef): Person | Cadre | undefined =>
  who.startsWith('p:') ? s.people.find((p) => `p:${p.id}` === who) : s.cadreList.find((c) => `c:${c.id}` === who);

const cadreShort = (c: Cadre): string => [c.last, c.first && c.first.charAt(0) + '.'].filter(Boolean).join(' ');

/** The name without the rank, as a bed shows it. */
export function bedText(person: Person | Cadre | undefined): string {
  if (!person) return '';
  return typeof person.id === 'number' ? shortName(person as Person) : cadreShort(person as Cadre);
}

/** The rank and the whole name, for a tip. */
export function fullText(person: Person | Cadre | undefined): string {
  if (!person) return '';
  const name = typeof person.id === 'number' ? fullName(person as Person) : `${person.last} ${person.first ?? ''}`;
  return `${rankTxt(person)} ${name}`.trim();
}

/** «κρεβάτι 1 κάτω», «κρεβάτι 10». */
export function bedName(at: Pick<SlotAt, 'item' | 'i'>): string {
  const level = bedLevels(at.item.k) > 1 ? ' ' + placeWord(at.item, at.i) : '';
  return `κρεβάτι ${at.item.no ?? ''}${level}`;
}

/** The first letter in capitals: the same words at the start of a line. */
export const first = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const doorWords = (doors: SlotAt[]): string =>
  (doors.length > 1 ? 'Φοριαμοί ' : 'Φοριαμός ') + doors.map((d) => slotCode(d.item, d.i)).join(', ');

/**
 * «Κρεβάτι 1 κάτω · Φοριαμοί Φ1, Φ2»; another θάλαμος than `here` is named.
 * @param onlyHere - leave out the φοριαμοί of other θάλαμοι (the side column gives each its own line)
 */
export function manLine(s: AppState, who: WhoRef, here?: string, onlyHere?: boolean): string {
  const { bedOf, lockersOf } = roomIndex(s);
  const bed = bedOf.get(who);
  const away = (at: SlotAt) => (at.plan.id === here ? '' : ` (${planName(s, at.plan)})`);
  const doors = lockersOf.get(who)?.filter((d) => !onlyHere || d.plan.id === here);
  const parts = [bed ? first(bedName(bed)) + away(bed) : 'Χωρίς κρεβάτι'];
  if (doors?.length) parts.push(doorWords(doors) + away(doors[0]));
  return parts.join(' · ');
}

/** A person as a row of a list. */
export const personRow = (person: Person | Cadre, who: WhoRef, note: string): PersonRow => {
  const name = whoName({ people: [person as Person], cadreList: [person as Cadre] }, who);
  const asm = 'asm' in person ? (person.asm ?? '') : '';
  return { who, name, note, find: upperKey(`${fullText(person)} ${name} ${asm}`) };
};

const active = (s: AppState): Person[] => s.people.filter((p) => p.active);
const ref = (p: Person): WhoRef => `p:${p.id}`;

// «ήρθε 30/12» for a man who came in the last two weeks.
const newcomer = (p: Person, today: string): string =>
  p.inOn && p.inOn <= today && daysBetween(p.inOn, today) <= 14 ? `ήρθε ${dmy(p.inOn).slice(0, 5)}` : '';
const daysBetween = (a: string, b: string): number => (Date.parse(b) - Date.parse(a)) / 86400000;

/** The soldiers of the θάλαμος of `plan` with no bed, then the ones with no θάλαμος. */
export function noBedHere(s: AppState, plan: RoomPlan, today: string): PersonRow[] {
  const { bedOf } = roomIndex(s);
  return active(s)
    .filter((p) => !bedOf.has(ref(p)) && (p.room == null || p.room === plan.room))
    .sort((a, b) => Number(a.room == null) - Number(b.room == null))
    .map((p) => personRow(p, ref(p), p.room == null ? 'χωρίς θάλαμο' : newcomer(p, today)));
}

/** The soldiers with no φοριαμός who sleep in `plan`, or belong to its θάλαμος and have no bed. */
export function noLockHere(s: AppState, plan: RoomPlan): PersonRow[] {
  const { bedOf, lockersOf } = roomIndex(s);
  return active(s).flatMap((p) => {
    const who = ref(p);
    if (lockersOf.has(who)) return [];
    const bed = bedOf.get(who);
    if (bed ? bed.plan.id !== plan.id : p.room !== plan.room && p.room != null) return [];
    return [personRow(p, who, bed ? `κρεβάτι ${bed.item.no ?? ''}` : '')];
  });
}

/** For a bed: the soldiers with no bed first, then the others with where they sleep now. */
export function bedGroups(s: AppState, here: string): PersonGroup[] {
  const { bedOf } = roomIndex(s);
  const where = (at: SlotAt) =>
    at.plan.id === here ? bedName(at) : `${planName(s, at.plan)}, ${at.item.no ?? ''}`.trim();
  const people = active(s);
  return [
    { title: 'Χωρίς κρεβάτι', rows: people.filter((p) => !bedOf.has(ref(p))).map((p) => personRow(p, ref(p), '')) },
    {
      title: 'Με κρεβάτι',
      rows: people.flatMap((p) => {
        const at = bedOf.get(ref(p));
        return at ? [personRow(p, ref(p), where(at))] : [];
      }),
    },
  ];
}

const nearFirst = (rows: PersonRow[], near: Set<WhoRef>): PersonRow[] =>
  [...rows].sort((a, b) => Number(near.has(b.who)) - Number(near.has(a.who)));

/**
 * For a φοριαμός: soldiers with none (the ones of this θάλαμος first), the other soldiers, then the στελέχη.
 * @param on - who is on it already
 * @param here - the plan of the φοριαμός
 */
export function lockGroups(s: AppState, on: readonly WhoRef[], here?: RoomPlan): PersonGroup[] {
  const near = new Set<WhoRef>(here && noLockHere(s, here).map((r) => r.who));
  const { lockersOf } = roomIndex(s);
  const codes = (who: WhoRef) => (lockersOf.get(who) ?? []).map((d) => slotCode(d.item, d.i)).join(', ');
  const out = new Set(on);
  const rows = (list: (Person | Cadre)[], who: (x: Person | Cadre) => WhoRef) =>
    list.flatMap((x) => (out.has(who(x)) ? [] : [personRow(x, who(x), codes(who(x)))]));
  const soldiers = rows(active(s), (p) => `p:${p.id as number}`);
  return [
    {
      title: 'Χωρίς φοριαμό',
      rows: nearFirst(
        soldiers.filter((r) => !r.note),
        near,
      ),
    },
    { title: 'Με φοριαμό', rows: soldiers.filter((r) => r.note) },
    {
      title: 'Στελέχη',
      rows: rows(
        s.cadreList.filter((c) => c.active),
        (c) => `c:${c.id as string}`,
      ),
    },
  ];
}

/** The groups with the rows that match every word of `query`; empty groups go. */
export function findIn(groups: PersonGroup[], query: string): PersonGroup[] {
  const words = upperKey(query).split(/\s+/).filter(Boolean);
  const has = (r: PersonRow) => words.every((w) => r.find.includes(w));
  return groups.flatMap((g) => {
    const rows = words.length ? g.rows.filter(has) : g.rows;
    return rows.length ? [{ ...g, rows }] : [];
  });
}
