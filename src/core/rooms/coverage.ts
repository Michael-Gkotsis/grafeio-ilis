// «Κάλυψη»: how many beds and φοριαμοί each θάλαμος has, who has none, and where one person is.
//
// Purpose: `coverageOf` (a row per θάλαμος and totals), `noBedList`, `noLockerList`, `placesOf` (for the cards).
// Does NOT: count a ref that is not live (valid.ts) or count who sleeps tonight (tonight.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the screen, the cards and the lists must say the same numbers.
// Covering test: test/room-coverage.test.ts.
import type { RoomPlan, WhoRef } from '../model/roomPlan';
import { roomLong } from '../model/roomNames';
import type { AppState } from '../model/state';
import { refOf, type PlaceRef } from './places';
import { slotCode } from './pieces';
import { cadrePlans, planName, soldierPlans } from './plans';
import { roomIndex, type RoomIndex, type SlotAt } from './roomIndex';

/**
 * The numbers of one θάλαμος or of a total. `beds` = every level of a bed = `taken` + `free` + `off` (broken) + `hold`
 * (kept). `lockers` = doors without the broken ones, `lockersTaken` = with somebody, `shared` = with two or more.
 * `noBed` / `noLocker` = people who sleep in the unit and have none.
 */
export interface CoverCount {
  beds: number;
  taken: number;
  free: number;
  off: number;
  hold: number;
  noBed: number;
  lockers: number;
  lockersTaken: number;
  shared: number;
  noLocker: number;
}
/** One θάλαμος. `plan` null = a θάλαμος of soldiers with people and no κάτοψη (all numbers are 0). */
export interface CoverRow extends CoverCount {
  plan: string | null;
  name: string;
  kind: 's' | 'c';
  room?: number;
}
export interface Coverage {
  rows: CoverRow[];
  total: { s: CoverCount; c: CoverCount; all: CoverCount };
}

const zero = (): CoverCount => ({
  beds: 0,
  taken: 0,
  free: 0,
  off: 0,
  hold: 0,
  noBed: 0,
  lockers: 0,
  lockersTaken: 0,
  shared: 0,
  noLocker: 0,
});

function addSlot(n: CoverCount, at: SlotAt): void {
  const st = at.item.slots![at.i].st;
  if (at.bed) {
    n.beds++;
    if (st) n[st]++;
    else if (at.live.length) n.taken++;
    else n.free++;
  } else if (st !== 'off') {
    n.lockers++;
    if (at.live.length) n.lockersTaken++;
    if (at.live.length > 1) n.shared++;
  }
}

const sum = (list: CoverCount[]): CoverCount =>
  list.reduce((a, b) => {
    const keys = Object.keys(a) as (keyof CoverCount)[];
    return Object.fromEntries(keys.map((k) => [k, a[k] + b[k]])) as unknown as CoverCount;
  }, zero());

/**
 * Soldiers in strength and cadre who live in, without a place in `has`. A man of a θάλαμος that nobody drew is not
 * asked for a place (we do not know its beds), so a unit that drew one θάλαμος does not see all the others as missing.
 */
function without(s: AppState, has: Map<WhoRef, unknown>) {
  const drawn = new Set<number | null | undefined>(soldierPlans(s).map((p) => p.room));
  if (drawn.size) drawn.add(null).add(undefined);
  return {
    soldiers: s.people.filter((p) => p.active && drawn.has(p.room) && !has.has(`p:${p.id}`)),
    cadre: s.roomPlans?.length ? s.cadreList.filter((c) => c.active && c.livesIn && !has.has(`c:${c.id}`)) : [],
  };
}

const refs = ({ soldiers, cadre }: ReturnType<typeof without>): WhoRef[] => [
  ...soldiers.map((p): WhoRef => `p:${p.id}`),
  ...cadre.map((c): WhoRef => `c:${c.id}`),
];

/** Soldiers in strength, then cadre who live in, who have no bed (nobody of a θάλαμος with no κάτοψη). */
export const noBedList = (s: AppState): WhoRef[] => refs(without(s, roomIndex(s).bedOf));
/** Soldiers in strength, then cadre who live in, who have no φοριαμός. */
export const noLockerList = (s: AppState): WhoRef[] => refs(without(s, roomIndex(s).lockersOf));

/** How many of `list` sleep in each θάλαμος (by their own room number). */
const byRoom = (list: { room: number | null }[]): Map<number, number> =>
  list.reduce((m, p) => (p.room == null ? m : m.set(p.room, (m.get(p.room) ?? 0) + 1)), new Map<number, number>());

/** The beds and doors of every plan, in one pass. */
const countPlans = (index: RoomIndex): Map<string, CoverCount> =>
  index.slots.reduce((m, at) => {
    const n = m.get(at.plan.id) ?? zero();
    addSlot(n, at);
    return m.set(at.plan.id, n);
  }, new Map<string, CoverCount>());

function planRows(s: AppState, counts: Map<string, CoverCount>, plans: RoomPlan[]): CoverRow[] {
  return plans.map((p) => ({
    ...(counts.get(p.id) ?? zero()),
    plan: p.id,
    name: planName(s, p),
    kind: p.kind,
    ...(p.kind === 's' && { room: p.room }),
  }));
}

/**
 * The θάλαμοι of soldiers by room (also those with people and no κάτοψη), then the ones of the cadre, and the totals.
 * A soldier with no θάλαμος counts only in the totals.
 */
export function coverageOf(s: AppState): Coverage {
  const index = roomIndex(s);
  const beds = without(s, index.bedOf);
  const lockers = without(s, index.lockersOf);
  const [noBed, noLocker] = [byRoom(beds.soldiers), byRoom(lockers.soldiers)];
  const counts = countPlans(index);
  const drawn = planRows(s, counts, soldierPlans(s)).map((r) => ({
    ...r,
    noBed: noBed.get(r.room!) ?? 0,
    noLocker: noLocker.get(r.room!) ?? 0,
  }));
  const have = new Set(drawn.map((r) => r.room));
  const bare = [...byRoom(s.people.filter((p) => p.active)).keys()]
    .filter((n) => !have.has(n))
    .map((room): CoverRow => {
      const name = roomLong(s.settings, room);
      return { ...zero(), plan: null, name, kind: 's', room };
    });
  const soldierRows = [...drawn, ...bare].sort((a, b) => a.room! - b.room!);
  const cadreRows = planRows(s, counts, cadrePlans(s));
  const sTotal = { ...sum(soldierRows), noBed: beds.soldiers.length, noLocker: lockers.soldiers.length };
  const cTotal = { ...sum(cadreRows), noBed: beds.cadre.length, noLocker: lockers.cadre.length };
  return { rows: [...soldierRows, ...cadreRows], total: { s: sTotal, c: cTotal, all: sum([sTotal, cTotal]) } };
}

/**
 * The people of a total that no line counts (soldiers with no θάλαμος, στελέχη with no bed), so the lines add up to it.
 * null when every one is counted. The paper, the screen and the table of «Αναλύσεις» give them a line «Χωρίς θάλαμο».
 */
export function unroomed(total: CoverCount, lines: CoverCount[]): CoverCount | null {
  const left = (k: 'noBed' | 'noLocker') => total[k] - lines.reduce((n, l) => n + l[k], 0);
  const [noBed, noLocker] = [left('noBed'), left('noLocker')];
  return noBed || noLocker ? { ...zero(), noBed, noLocker } : null;
}

/** A place of a person for a card: the code («8Α», «Φ7») and the θάλαμος. */
export interface PersonPlace extends PlaceRef {
  code: string;
  name: string;
  /** A φοριαμός in another θάλαμος than his bed (a soldier with no bed: than his room). */
  other?: true;
}

/** The bed and the φοριαμοί of one person. */
export function placesOf(s: AppState, who: WhoRef): { bed: PersonPlace | null; lockers: PersonPlace[] } {
  const index = roomIndex(s);
  const bed = index.bedOf.get(who);
  const room = who.startsWith('p:') ? s.people.find((p) => `p:${p.id}` === who)?.room : undefined;
  const place = (at: SlotAt): PersonPlace => ({
    ...refOf(at),
    code: slotCode(at.item, at.i),
    name: planName(s, at.plan),
  });
  const away = (at: SlotAt) => (bed ? at.plan.id !== bed.plan.id : room != null && at.plan.room !== room);
  const lockers = (index.lockersOf.get(who) ?? []).map((at) => ({
    ...place(at),
    ...(away(at) && { other: true as const }),
  }));
  return { bed: bed ? place(bed) : null, lockers };
}
