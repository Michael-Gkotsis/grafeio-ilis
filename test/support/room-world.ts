// A small made-up world of θάλαμοι for the tests of the places: state, plans, commands and a database round trip.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { apply, type Command } from '../../src/shared/commands';
import { Store } from '../../src/main/db';
import { emptyState, type AppState } from '../../src/core/model/state';
import type { RoomItem, RoomPlan, RoomSlot, WhoRef } from '../../src/core/model/roomPlan';
import type { Cadre } from '../../src/core/model/cadreRecord';
import { newSlots, ROOM_PIECES } from '../../src/core/rooms/pieces';
import { fakePeople } from '../fixtures';

const WASM = path.join(
  path.dirname(createRequire(import.meta.url).resolve('sql.js/dist/sql-wasm.js')),
  'sql-wasm.wasm',
);
let n = 0;
export const ctx = { today: '2027-01-01', newId: () => 'u' + ++n };

export const item = (id: string, k: string, o: Partial<RoomItem> = {}): RoomItem => {
  const def = ROOM_PIECES.find((p) => p.k === k)!;
  const slots = newSlots(k);
  return { id, k, x: 10, y: 10, w: def.w, h: def.h, ...(slots.length && { slots }), ...o };
};
/** A θάλαμος with `bunks` bunks (numbers 1..) and `doors` single φοριαμοί (Φ1..). Piece ids: b1.., l1... */
export function roomPlan(id: string, room: number | null, bunks: number, doors: number): RoomPlan {
  const items = [
    ...Array.from({ length: bunks }, (_, i) => item('b' + (i + 1), 'bed2', { no: String(i + 1), y: 10 + i * 100 })),
    ...Array.from({ length: doors }, (_, i) =>
      item('l' + (i + 1), 'lock1', { x: 400, y: 10 + i * 60, slots: [{ no: String(i + 1) }] }),
    ),
  ];
  const base = { id, name: '', w: 800, h: 2000, items };
  return room ? { ...base, kind: 's', room } : { ...base, kind: 'c', name: 'Στελεχών' };
}
export const cadre = (id: string, o: Partial<Cadre> = {}): Cadre => ({
  id,
  rank: 'ΛΧΙΑΣ',
  hk: 'Λοχίες',
  last: 'ΝΙΚΟΥ' + id.toUpperCase(),
  first: 'ΠΕΤΡΟΣ',
  active: true,
  ...o,
});
/** Soldiers in the given θάλαμοι (null = none), in order; ids 1.. */
export function world(rooms: (number | null)[], o: Partial<AppState> = {}): AppState {
  const base = emptyState();
  return {
    ...base,
    settings: { ...base.settings, rooms: { ...(base.settings.rooms ?? {}), n: 8 } as never },
    people: fakePeople(rooms.length).map((p, i) => ({ ...p, room: rooms[i] })),
    ...o,
  };
}
export const run = (s: AppState, c: Command) => apply(s, c, ctx);
export const step = (s: AppState, c: Command): AppState => run(s, c).state;
export const error = (s: AppState, c: Command): string => {
  try {
    run(s, c);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};
export const slot = (s: AppState, plan: string, itemId: string, i = 0): RoomSlot =>
  s.roomPlans!.find((p) => p.id === plan)!.items.find((x) => x.id === itemId)!.slots![i];
export const whoOn = (s: AppState, plan: string, itemId: string, i = 0): WhoRef[] => slot(s, plan, itemId, i).who ?? [];
export const roomOf = (s: AppState, id: number) => s.people.find((p) => p.id === id)!.room;

/** A database in a new folder that holds `s`. */
export async function dbOf(s: AppState): Promise<Store> {
  const store = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'girw-')), WASM);
  await store.open();
  store.commit(s);
  return store;
}
/** Commits the command, undoes it and returns [state after, state after the undo, state before]. */
export async function roundTrip(s: AppState, c: Command) {
  const store = await dbOf(s);
  const before = JSON.parse(JSON.stringify(store.state)) as AppState;
  const patch = store.commit(run(store.state, c).state);
  const after = JSON.parse(JSON.stringify(store.state)) as AppState;
  store.revert(patch);
  const undone = JSON.parse(JSON.stringify(store.state)) as AppState;
  store.close();
  return { before, after, undone };
}
/** What the commands of the places change. */
export const placeData = (s: AppState) => ({ plans: s.roomPlans, people: s.people, cadre: s.cadreList });
