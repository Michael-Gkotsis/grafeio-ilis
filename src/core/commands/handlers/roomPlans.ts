// Handler: the κατόψεις of the θάλαμοι: `saveRoomPlan`, `deleteRoomPlan`, `copyRoomPlan`.
//
// Purpose: each command changes `state.roomPlans` (kv «roomPlans») and nothing else; one command = one undo.
// Does NOT: give a bed or a φοριαμός to a person, or change `Person.room`.
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Covering test: test/room-plans.test.ts.
import { upperKey } from '../../lib/text';
import type { RoomItem, RoomPlan, RoomSlot } from '../../model/roomPlan';
import { roomLong } from '../../model/roomNames';
import { roomCfg } from '../../model/settingsAccess';
import type { AppState } from '../../model/state';
import { noProblem } from '../../rooms/numbers';
import { isBed, isLock } from '../../rooms/pieces';
import { cleanCopy, planName, planOfRoom } from '../../rooms/plans';
import { readRoomPlans, ROOM_LIMITS } from '../../rooms/readPlans';
import type { CommandOf, Ctx, Result } from '../types';

const NAME_MAX = 40;

const done = (s: AppState, roomPlans: RoomPlan[], text: string): Result => ({
  state: { ...s, roomPlans },
  text,
  files: [],
});

const roomExists = (s: AppState, n: number): boolean => Number.isInteger(n) && n >= 1 && n <= roomCfg(s.settings).n;

/** The cleaned plan, or a refusal when its size or a piece is not right. */
function checkedShape(raw: RoomPlan): RoomPlan {
  const side = (n: number) => n >= ROOM_LIMITS.min && n <= ROOM_LIMITS.max;
  if (!side(raw.w) || !side(raw.h)) throw new Error('Το πλάτος και το βάθος είναι από 1,50 ως 30 μέτρα.');
  if (raw.items.length > ROOM_LIMITS.items) throw new Error(`Έως ${ROOM_LIMITS.items} κομμάτια σε έναν θάλαμο.`);
  const [plan] = readRoomPlans([raw]);
  if (!plan || plan.items.length !== raw.items.length) throw new Error('Η κάτοψη δεν είναι σωστή.');
  const out = raw.items.some((i) => i.x < 0 || i.y < 0 || i.x + i.w > raw.w || i.y + i.h > raw.h);
  if (out) throw new Error('Ένα κομμάτι βγαίνει έξω από τον θάλαμο.');
  return plan;
}

/** Refuses a room number or a name that another κάτοψη has. */
function checkPlace(s: AppState, plan: RoomPlan): void {
  const others = (s.roomPlans ?? []).filter((p) => p.id !== plan.id && p.kind === plan.kind);
  if (plan.kind === 'c') {
    if (!plan.name || plan.name.length > NAME_MAX) throw new Error(`Γράψε όνομα θαλάμου (έως ${NAME_MAX} γράμματα).`);
    if (others.some((p) => upperKey(p.name) === upperKey(plan.name)))
      throw new Error(`Υπάρχει ήδη θάλαμος «${plan.name}».`);
    return;
  }
  const room = plan.room!;
  if (!roomExists(s, room)) throw new Error(`Ο θάλαμος ${room} δεν υπάρχει.`);
  if (others.some((p) => p.room === room)) throw new Error(`Ο ${roomLong(s.settings, room)} έχει ήδη κάτοψη.`);
}

/** Bed, φοριαμός or neither: people stay on a place only while the piece is the same sort. */
const sort = (k: string): string => (isBed(k) ? 'bed' : isLock(k) ? 'lock' : k);

/** The places of a piece with the people of the stored piece, whatever the command says. */
function keptPeople(item: RoomItem, old: RoomItem | undefined): RoomItem {
  if (!item.slots || !Array.isArray(item.slots)) return item;
  const from = old && sort(old.k) === sort(item.k) ? old.slots : undefined;
  const slots = item.slots.map((slot, i): RoomSlot => {
    const { who: _sent, ...rest } = slot;
    const who = from?.[i]?.who;
    return who ? { ...rest, who } : rest;
  });
  return { ...item, slots };
}

/** How many people are on the beds or the φοριαμοί of these plans (a person on two places counts once). */
function peopleOn(plans: RoomPlan[], test: (k: string) => boolean): Set<string> {
  return new Set(
    plans.flatMap((p) =>
      p.items.flatMap((it) => (test(it.k) ? (it.slots ?? []).flatMap((x) => (x.who ?? []).map((w) => p.id + w)) : [])),
    ),
  );
}

/** «, έφυγαν 2 άτομα από τα κρεβάτια» for the people of `before` who have no place in `after`; '' when none. */
function leftText(before: RoomPlan[], after: RoomPlan[]): string {
  const part = (test: (k: string) => boolean, where: string): string => {
    const now = peopleOn(after, test);
    const n = [...peopleOn(before, test)].filter((x) => !now.has(x)).length;
    if (!n) return '';
    return `, ${n === 1 ? 'έφυγε 1 άτομο' : `έφυγαν ${n} άτομα`} από ${where}`;
  };
  return part(isBed, 'τα κρεβάτια') + part(isLock, 'τους φοριαμούς');
}

function save(s: AppState, c: CommandOf<'saveRoomPlan'>): Result {
  const list = s.roomPlans ?? [];
  const clean = checkedShape(c.plan);
  checkPlace(s, clean);
  const bad = noProblem(clean);
  if (bad) throw new Error(bad);
  const old = list.find((p) => p.id === clean.id);
  const before = new Map((old?.items ?? []).map((it) => [it.id, it]));
  const plan = { ...clean, items: clean.items.map((it) => keptPeople(it, before.get(it.id))) };
  if (old && JSON.stringify(old) === JSON.stringify(plan)) return { state: s, text: '', files: [] };
  const next = old ? list.map((p) => (p === old ? plan : p)) : [...list, plan];
  const what = old ? 'άλλαξε' + leftText([old], [plan]) : 'νέα';
  return done(s, next, `Κάτοψη «${planName(s, plan)}»: ${what}`);
}

function remove(s: AppState, c: CommandOf<'deleteRoomPlan'>): Result {
  const list = s.roomPlans ?? [];
  const old = list.find((p) => p.id === c.id);
  if (!old) throw new Error('Η κάτοψη δεν υπάρχει.');
  const next = list.filter((p) => p !== old);
  return done(s, next, `Κάτοψη «${planName(s, old)}»: σβήστηκε${leftText([old], [])}`);
}

/** The drawings for the soldiers' rooms: a replaced plan keeps its id, so its row of the journal is changed, not dropped. */
function toRooms(s: AppState, from: RoomPlan, rooms: number[], ctx: Ctx): RoomPlan[] {
  return rooms.map((room): RoomPlan => {
    const drawing = cleanCopy(from, ctx.newId);
    return { ...drawing, id: planOfRoom(s, room)?.id ?? drawing.id, kind: 's', room, name: '' };
  });
}

/** The drawings for plans of στελέχη: each keeps its id and name. */
function intoPlans(s: AppState, from: RoomPlan, ids: string[], ctx: Ctx): RoomPlan[] {
  return ids.map((id): RoomPlan => {
    const old = s.roomPlans?.find((p) => p.id === id && p.kind === 'c');
    if (!old) throw new Error('Η κάτοψη δεν υπάρχει.');
    const { room: _room, ...drawing } = cleanCopy(from, ctx.newId);
    return { ...drawing, id, kind: 'c', name: old.name };
  });
}

function copy(s: AppState, c: CommandOf<'copyRoomPlan'>, ctx: Ctx): Result {
  const list = s.roomPlans ?? [];
  const from = list.find((p) => p.id === c.id);
  if (!from) throw new Error('Η κάτοψη δεν υπάρχει.');
  const rooms = [...new Set(c.rooms)].filter((n) => n !== from.room).sort((a, b) => a - b);
  const into = [...new Set(c.into ?? [])].filter((id) => id !== from.id);
  if (!rooms.length && !into.length) throw new Error('Διάλεξε θαλάμους.');
  const missing = rooms.find((n) => !roomExists(s, n));
  if (missing !== undefined) throw new Error(`Ο θάλαμος ${missing} δεν υπάρχει.`);
  const made = [...toRooms(s, from, rooms, ctx), ...intoPlans(s, from, into, ctx)];
  const byId = new Map(made.map((p) => [p.id, p]));
  const replaced = list.filter((p) => byId.has(p.id));
  const added = made.filter((p) => !replaced.some((o) => o.id === p.id));
  const next = [...list.map((p) => byId.get(p.id) ?? p), ...added];
  const names = made.map((p) => planName(s, p)).join(', ');
  const text = `Κάτοψη «${planName(s, from)}»: αντιγράφηκε σε ${names}${leftText(replaced, [])}`;
  return done(s, next, text);
}

/** Handler of `saveRoomPlan`, `deleteRoomPlan` and `copyRoomPlan`. */
export function handleRoomPlan(
  s: AppState,
  c: CommandOf<'saveRoomPlan' | 'deleteRoomPlan' | 'copyRoomPlan'>,
  ctx: Ctx,
): Result {
  if (c.t === 'saveRoomPlan') return save(s, c);
  return c.t === 'deleteRoomPlan' ? remove(s, c) : copy(s, c, ctx);
}
