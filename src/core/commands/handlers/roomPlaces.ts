// Handler: people on the beds and φοριαμοί of the κατόψεις, broken and kept places, and who of the cadre lives in.
//
// Purpose: `handleRoomPlace` (the commands of roomPlaceCmds.ts); one command = one undo.
// Does NOT: draw or delete a κάτοψη (roomPlans.ts) or propose who goes where (rooms/spread.ts). A cadre member never
//   gets a room number; a bed marks him as living in.
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Why: `Person.room` changes here as in `updatePerson`: only the field, nothing else follows from it in a command.
// @decision Michael 1/1/2027: a soldier has one bed and it is in his θάλαμος; φοριαμοί are free of both rules.
// Covering test: test/room-places.test.ts.
import type { RoomPlan, RoomSlot, WhoRef } from '../../model/roomPlan';
import { roomCfg } from '../../model/settingsAccess';
import type { AppState } from '../../model/state';
import {
  placeText,
  refOf,
  removeWho,
  rewrite,
  slotAt,
  staying,
  stored,
  placesWith,
  whoName,
  withWho,
} from '../../rooms/places';
import { roomIndex, type SlotAt } from '../../rooms/roomIndex';
import type { CommandOf, Result } from '../types';

const HOLD_MAX = 40;

const done = (state: AppState, text: string): Result => ({ state, text, files: [] });
const isSoldier = (ref: WhoRef): boolean => ref.startsWith('p:');
const pidOf = (ref: WhoRef): number => +ref.slice(2);

function checkPerson(s: AppState, who: WhoRef): void {
  const found = isSoldier(who)
    ? s.people.some((p) => p.active && p.id === pidOf(who))
    : s.cadreList.some((c) => c.active && `c:${c.id}` === who);
  if (!found) throw new Error('Δεν βρέθηκε το άτομο στη δύναμη.');
}

/** Who is on the place; a name that ends with an initial brings its own full stop. */
const takenText = (s: AppState, at: SlotAt): string =>
  `Στη θέση ${placeText(s, at)} είναι: ${whoName(s, at.live[0]).replace(/\.$/, '')}.`;

/** A soldier sleeps only in a θάλαμος of soldiers that still exists. */
function checkBedPlan(s: AppState, who: WhoRef, plan: RoomPlan): void {
  if (!isSoldier(who)) return;
  if (plan.kind !== 's') throw new Error(`${whoName(s, who)}: στρατιώτης δεν παίρνει κρεβάτι σε θάλαμο στελεχών.`);
  if (plan.room! > roomCfg(s.settings).n) throw new Error(`Ο θάλαμος ${plan.room} δεν υπάρχει.`);
}

/** The soldiers of `rooms` with their new room; the same list when nothing changes. */
function withRooms(s: AppState, rooms: Map<WhoRef, number>): AppState['people'] {
  const changes = (p: AppState['people'][number]) => {
    const room = rooms.get(`p:${p.id}`);
    return room !== undefined && p.room !== room ? room : undefined;
  };
  if (!s.people.some((p) => changes(p) !== undefined)) return s.people;
  return s.people.map((p) => {
    const room = changes(p);
    return room === undefined ? p : { ...p, room };
  });
}

/** The cadre of `who` who lived out now live in: a bed says they sleep in the unit. The same list when none did. */
function livingIn(s: AppState, who: WhoRef[]): AppState['cadreList'] {
  const out = new Set(s.cadreList.filter((c) => !c.livesIn && who.includes(`c:${c.id}`)));
  if (!out.size) return s.cadreList;
  return s.cadreList.map((c) => (out.has(c) ? { ...c, livesIn: true as const } : c));
}

/** A fine place with these people: nothing broken or kept stays on it. */
const takenBy = (who: WhoRef[]) => (slot: RoomSlot) => {
  const { st: _st, txt: _txt, ...rest } = slot;
  return withWho(rest, who);
};

function checkFree(s: AppState, at: SlotAt, mode?: 'swap' | 'out'): void {
  const slot = at.item.slots![at.i];
  if (slot.st === 'off') throw new Error(`Χαλασμένη θέση: ${placeText(s, at)}.`);
  if (slot.st === 'hold' && mode !== 'out')
    throw new Error(`Κρατημένη θέση για ${slot.txt ?? ''}: ${placeText(s, at)}.`);
  if (at.live.length && !mode) throw new Error(takenText(s, at));
}

function giveBed(s: AppState, c: CommandOf<'giveBed'>): Result {
  const at = slotAt(s, c, true);
  if (at.live[0] === c.who) return done(s, '');
  checkPerson(s, c.who);
  checkBedPlan(s, c.who, at.plan);
  checkFree(s, at, c.mode);
  const other = at.live[0];
  const old = c.mode === 'swap' && other ? roomIndex(s).bedOf.get(c.who) : undefined;
  if (old) checkBedPlan(s, other, old.plan);
  const refs = new Set(other ? [c.who, other] : [c.who]);
  let roomPlans = rewrite(removeWho(s, refs, true), refOf(at), takenBy([c.who]));
  if (old) roomPlans = rewrite(roomPlans, refOf(old), takenBy([other]));
  const rooms = new Map<WhoRef, number>();
  if (isSoldier(c.who)) rooms.set(c.who, at.plan.room!);
  if (old && isSoldier(other)) rooms.set(other, old.plan.room!);
  const text = `${whoName(s, c.who)}: ${placeText(s, at)}`;
  const second = other ? ` · ${whoName(s, other)}: ${old ? placeText(s, old) : 'χωρίς κρεβάτι'}` : '';
  const cadreList = livingIn(s, old ? [c.who, other] : [c.who]);
  return done({ ...s, roomPlans, cadreList, people: withRooms(s, rooms) }, text + second);
}

function giveLocker(s: AppState, c: CommandOf<'giveLocker'>): Result {
  const at = slotAt(s, c, false);
  if (c.on) {
    if (at.live.includes(c.who)) return done(s, '');
    checkPerson(s, c.who);
    const slot = at.item.slots![at.i];
    if (slot.st === 'off') throw new Error(`Χαλασμένη θέση: ${placeText(s, at)}.`);
    if (slot.st === 'hold') throw new Error(`Κρατημένη θέση για ${slot.txt ?? ''}: ${placeText(s, at)}.`);
  } else if (!stored(at).includes(c.who)) return done(s, '');
  const others = staying(s, at).filter((w) => w !== c.who);
  const roomPlans = rewrite(s.roomPlans ?? [], refOf(at), (x) => withWho(x, c.on ? [...others, c.who] : others));
  const what = c.on ? placeText(s, at) : `έφυγε από ${placeText(s, at)}`;
  return done({ ...s, roomPlans }, `${whoName(s, c.who)}: ${what}`);
}

/** `leaveBed` and `leaveLockers`: off every place of that sort, also where his ref no longer counts. */
function leave(s: AppState, who: WhoRef, bed: boolean): Result {
  const refs = new Set([who]);
  const all = placesWith(s, refs, bed);
  if (!all.length) throw new Error(`${whoName(s, who)}: δεν έχει ${bed ? 'κρεβάτι' : 'φοριαμό'}.`);
  const live = all.filter((at) => at.live.includes(who));
  const where = (live.length ? live : all).map((at) => placeText(s, at)).join(' · ');
  return done({ ...s, roomPlans: removeWho(s, refs, bed) }, `${whoName(s, who)}: έφυγε από ${where}`);
}

/** «χαλασμένο» / «χαλασμένος»: a bed is neuter, a φοριαμός masculine. */
function stateWords(at: SlotAt, st: 'off' | 'hold' | null, txt: string): string {
  const end = at.bed ? 'ο' : 'ος';
  if (st === 'off') return 'χαλασμέν' + end;
  return st === 'hold' ? `κρατημέν${end} για ${txt}` : 'ξανά ελεύθερ' + end;
}

function setPlace(s: AppState, c: CommandOf<'setPlace'>): Result {
  const at = slotAt(s, c);
  const slot = at.item.slots![at.i];
  const txt = c.st === 'hold' ? (c.txt ?? '').trim() : '';
  if (c.st === 'hold') {
    if (!txt || txt.length > HOLD_MAX) throw new Error(`Γράψε για ποιον (έως ${HOLD_MAX} γράμματα).`);
    if (at.live.length) throw new Error(takenText(s, at));
  }
  if ((slot.st ?? null) === c.st && (c.st !== 'hold' || slot.txt === txt)) return done(s, '');
  // a broken or fine place keeps its people (back when repaired); a kept one has nobody
  const who = c.st === 'hold' ? [] : staying(s, at);
  const roomPlans = rewrite(s.roomPlans ?? [], refOf(at), (x) => {
    const { st: _st, txt: _txt, ...rest } = x;
    return withWho({ ...rest, ...(c.st && { st: c.st }), ...(txt && { txt }) }, who);
  });
  const out = c.st === 'off' && at.live.length ? ` (${at.live.map((w) => whoName(s, w)).join(', ')})` : '';
  const place = placeText(s, at);
  return done(
    { ...s, roomPlans },
    `${place.charAt(0).toUpperCase() + place.slice(1)}: ${stateWords(at, c.st, txt)}${out}`,
  );
}

const changed = (what: string): Error => new Error(`${what} Άλλαξε κάτι στο μεταξύ: κάνε ξανά το μοίρασμα.`);

/** Checks a proposal of spread.ts against today: each place still free and fine, each person still without one. */
function checkSpread(s: AppState, list: CommandOf<'spreadPlaces'>['beds'], bed: boolean): SlotAt[] {
  const { bedOf, lockersOf } = roomIndex(s);
  const has = bed ? bedOf : lockersOf;
  const added = new Map<SlotAt, number>();
  const seen = new Set<WhoRef>();
  return list.map((give) => {
    const at = slotAt(s, give, bed);
    checkPerson(s, give.who);
    if (bed) checkBedPlan(s, give.who, at.plan);
    const here = added.get(at) ?? 0;
    const room = bed ? 0 : (give.with ?? 0);
    if (at.item.slots![at.i].st || at.live.length + here > room)
      throw changed(`Η θέση ${placeText(s, at)} δεν είναι ελεύθερη.`);
    if (has.has(give.who) || seen.has(give.who)) throw changed(`${whoName(s, give.who)}: έχει ήδη θέση.`);
    added.set(at, here + 1);
    seen.add(give.who);
    return at;
  });
}

const count = (n: number, one: string, many: string): string => (n ? `${n} ${n === 1 ? one : many}` : '');

function spread(s: AppState, c: CommandOf<'spreadPlaces'>): Result {
  const beds = checkSpread(s, c.beds, true);
  const lockers = checkSpread(s, c.lockers, false);
  if (!beds.length && !lockers.length) return done(s, '');
  // old refs of these people on other beds go, so nobody gets a second bed back later
  const withBeds = beds.reduce(
    (plans, at, i) => rewrite(plans, refOf(at), takenBy([c.beds[i].who])),
    removeWho(s, new Set(c.beds.map((g) => g.who)), true),
  );
  const onDoor = lockers.reduce(
    (m, at, i) => m.set(at, [...(m.get(at) ?? staying(s, at)), c.lockers[i].who]),
    new Map<SlotAt, WhoRef[]>(),
  );
  const roomPlans = [...onDoor].reduce(
    (plans, [at, who]) => rewrite(plans, refOf(at), (x) => withWho(x, who)),
    withBeds,
  );
  const rooms = new Map(
    beds.flatMap((at, i) => (isSoldier(c.beds[i].who) ? [[c.beds[i].who, at.plan.room!] as const] : [])),
  );
  const parts = [count(beds.length, 'κρεβάτι', 'κρεβάτια'), count(lockers.length, 'φοριαμός', 'φοριαμοί')];
  return done({ ...s, roomPlans, people: withRooms(s, rooms) }, 'Μοίρασμα θέσεων: ' + parts.filter(Boolean).join(', '));
}

function livesIn(s: AppState, c: CommandOf<'setLivesIn'>): Result {
  const ids = new Set(c.cids);
  const known = s.cadreList.filter((x) => ids.has(x.id));
  if (!known.length) throw new Error('Διάλεξε στελέχη.');
  const change = new Set(known.filter((x) => !!x.livesIn !== c.on));
  if (!change.size) return done(s, '');
  const cadreList = s.cadreList.map((x) => {
    if (!change.has(x)) return x;
    const { livesIn: _old, ...rest } = x;
    return c.on ? { ...rest, livesIn: true as const } : rest;
  });
  const who = change.size === 1 ? whoName(s, `c:${[...change][0].id}`) : `${change.size} στελέχη`;
  const verb = change.size === 1 ? 'μένει' : 'μένουν';
  return done({ ...s, cadreList }, `${who}: ${c.on ? '' : 'δεν '}${verb} στη μονάδα`);
}

type PlaceCmd = CommandOf<
  'giveBed' | 'leaveBed' | 'giveLocker' | 'leaveLockers' | 'setPlace' | 'spreadPlaces' | 'setLivesIn'
>;

/** Handler of the commands of the places of the κατόψεις. */
export function handleRoomPlace(s: AppState, c: PlaceCmd): Result {
  if (c.t === 'giveBed') return giveBed(s, c);
  if (c.t === 'giveLocker') return giveLocker(s, c);
  if (c.t === 'leaveBed' || c.t === 'leaveLockers') return leave(s, c.who, c.t === 'leaveBed');
  if (c.t === 'setPlace') return setPlace(s, c);
  return c.t === 'spreadPlaces' ? spread(s, c) : livesIn(s, c);
}
