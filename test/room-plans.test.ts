// Κατόψεις of the θάλαμοι: the pieces, the numbers, the reader, who counts, the commands with their undo, the database.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { apply, type Command } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { KV_ENTRIES, KV_KEYS } from '../src/main/shared/db/kv';
import { KV_DESK } from '../src/core/org/deskMap';
import { AREA_OF_KV } from '../src/core/org/journalAreas';
import { emptyState, type AppState } from '../src/core/model/state';
import type { RoomItem, RoomPlan, RoomSlot } from '../src/core/model/roomPlan';
import type { Cadre } from '../src/core/model/cadreRecord';
import { bedLevels, lockDoors, newSlots, ROOM_PIECES, slotCode } from '../src/core/rooms/pieces';
import { noProblem, numbered, renumber } from '../src/core/rooms/numbers';
import { readRoomPlans } from '../src/core/rooms/readPlans';
import { cadrePlans, cleanCopy, countsOf, planName, planOfRoom, soldierPlans } from '../src/core/rooms/plans';
import { liveWho } from '../src/core/rooms/valid';
import { fakePeople } from './fixtures';

const WASM = path.join(
  path.dirname(createRequire(import.meta.url).resolve('sql.js/dist/sql-wasm.js')),
  'sql-wasm.wasm',
);
let n = 0;
const ctx = { today: '2027-01-01', newId: () => 'u' + ++n };

const item = (id: string, k: string, o: Partial<RoomItem> = {}): RoomItem => {
  const def = ROOM_PIECES.find((p) => p.k === k)!;
  const slots = newSlots(k);
  return { id, k, x: 10, y: 10, w: def.w, h: def.h, ...(slots.length && { slots }), ...o };
};
const bunk = (o: Partial<RoomItem> = {}) => item('b', 'bed2', { no: '1', ...o });
const locker = (o: Partial<RoomItem> = {}) => item('l', 'lock2', { y: 200, slots: [{ no: '1' }, { no: '2' }], ...o });
const plan = (o: Partial<RoomPlan> = {}): RoomPlan => ({
  id: 'r1',
  kind: 's',
  room: 3,
  name: '',
  w: 800,
  h: 600,
  items: [bunk(), locker()],
  ...o,
});
const state = (o: Partial<AppState> = {}): AppState => ({ ...emptyState(), people: fakePeople(6), ...o });
const run = (s: AppState, c: Command) => apply(s, c, ctx);
const save = (s: AppState, p: RoomPlan) => run(s, { t: 'saveRoomPlan', plan: p });
const error = (s: AppState, c: Command): string => {
  try {
    run(s, c);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
};
/** The plan with these people: item 0 = the bunk, item 1 = the locker. */
const peopled = (p: RoomPlan, beds: RoomSlot[], locks: RoomSlot[]): RoomPlan => ({
  ...p,
  items: [
    { ...p.items[0], slots: beds },
    { ...p.items[1], slots: locks },
  ],
});
const full = () =>
  peopled(plan(), [{ who: ['p:1'] }, { who: ['p:2'] }], [{ no: '1', who: ['p:1', 'c:k'] }, { no: '2' }]);

describe('the pieces', () => {
  it('has the list of the screen with its ids and sizes', () => {
    expect(ROOM_PIECES.map((p) => `${p.k} ${p.w}x${p.h}`)).toEqual([
      'bed1 200x90',
      'bed2 200x90',
      'bed3 200x90',
      'lock1 50x50',
      'lock2 100x50',
      'lock3 150x50',
      'door 100x10',
      'win 120x10',
      'part 200x10',
      'table 120x70',
      'rack 150x30',
      'col 40x40',
      'box 100x50',
    ]);
    expect(ROOM_PIECES.filter((p) => p.wall).map((p) => p.k)).toEqual(['door', 'win']);
    expect(ROOM_PIECES.filter((p) => p.named).map((p) => p.k)).toEqual(['box']);
    expect([bedLevels('bed3'), bedLevels('lock1'), lockDoors('lock3'), lockDoors('toString')]).toEqual([3, 0, 3, 0]);
    expect(newSlots('bed2')).toEqual([{}, {}]);
    expect(newSlots('door')).toEqual([]);
  });
  it('slot codes', () => {
    const codes = (it: RoomItem) => (it.slots ?? []).map((_, i) => slotCode(it, i));
    expect(codes(item('a', 'bed1', { no: '10' }))).toEqual(['10']);
    expect(codes(item('a', 'bed2', { no: '3' }))).toEqual(['3Α', '3Κ']);
    expect(codes(item('a', 'bed3', { no: '3' }))).toEqual(['3Α', '3Μ', '3Κ']);
    expect(codes(locker({ slots: [{ no: '7' }, { no: '8' }] }))).toEqual(['Φ7', 'Φ8']);
  });
});

describe('the numbers', () => {
  it('numbered gives the smallest free number; beds and lockers count apart', () => {
    const out = numbered([
      item('a', 'bed2'),
      item('b', 'bed1', { no: '1' }),
      item('c', 'bed1'),
      locker({ slots: [{}, { no: '1' }] }),
    ]);
    expect(out.slice(0, 3).map((i) => i.no)).toEqual(['2', '1', '3']);
    expect(out[3].slots!.map((s) => s.no)).toEqual(['2', '1']);
  });
  it('renumber goes down the left column, then to the right; turned doors count from the other end', () => {
    const out = renumber([
      item('a', 'bed2', { x: 600, y: 10, no: '9' }),
      item('b', 'bed2', { x: 10, y: 200, no: '9' }),
      item('c', 'bed2', { x: 15, y: 10, no: '9' }),
      locker({ r: 180 }),
    ]);
    expect(out.map((i) => i.no)).toEqual(['3', '2', '1', undefined]);
    expect(out[3].slots!.map((s) => s.no)).toEqual(['2', '1']);
  });
  it('noProblem names empty, long and double numbers', () => {
    const why = (items: RoomItem[]) => noProblem({ items });
    expect(why([bunk(), locker()])).toBeNull();
    expect(why([item('a', 'bed1')])).toBe('Ένα κρεβάτι δεν έχει αριθμό.');
    expect(why([item('a', 'bed1', { no: '1234567' })])).toContain('έως 6');
    expect(why([item('a', 'bed1', { no: '3α' }), item('b', 'bed1', { no: '3Α' })])).toBe(
      'Δύο κρεβάτια έχουν τον αριθμό «3Α».',
    );
    expect(why([locker({ slots: [{ no: '4' }, { no: '4' }] })])).toBe('Δύο φοριαμοί έχουν τον αριθμό «4».');
  });
});

describe('the reader', () => {
  it('never throws on junk', () => {
    for (const x of [null, 1, 'x', {}, [null, 1, 'x', [], {}, { id: 'a' }, { id: 'a', kind: 's', w: 800, h: 600 }]])
      expect(readRoomPlans(x)).toEqual([]);
  });
  it('drops repeats, clamps sizes, keeps what it does not know', () => {
    const raw = [
      {
        id: 'r1',
        kind: 's',
        room: 2,
        name: 'x',
        w: 10,
        h: 99999,
        later: 1,
        items: [
          {
            id: 'b',
            k: 'bed2',
            x: -4.4,
            y: 10.6,
            w: 200,
            h: 90,
            r: 45,
            slots: [{ who: ['p:1', 'p:2', 'x'], st: 'no' }],
          },
          { id: 'b', k: 'bed1', x: 0, y: 0, w: 1, h: 1 },
          { id: 'n', k: 'sofa', x: 0, y: 0, w: 80, h: 80, colour: 'red', slots: [{ who: ['p:3'] }] },
          { id: 'l', k: 'lock1', x: 0, y: 0, w: 50, h: 50, slots: [{ who: ['p:1', 'p:1', 'c:k', 'p:0'] }, {}] },
          { id: 'd', k: 'door', x: 0, y: 0, w: 100, h: 10, slots: [{}] },
          { id: 'bad', k: 'bed1' },
        ],
      },
      { id: 'r1', kind: 'c', name: 'Α', w: 500, h: 500, items: [] },
      { id: 'r2', kind: 's', room: 2, w: 500, h: 500, items: [] },
      { id: 'r3', kind: 'c', name: ' Στελέχη ', w: 500, h: 500 },
    ];
    const [a, c, ...rest] = readRoomPlans(raw);
    expect(rest).toEqual([]);
    expect(a).toMatchObject({ id: 'r1', room: 2, name: '', w: 150, h: 3000, later: 1 });
    expect(a.items.map((i) => i.id)).toEqual(['b', 'n', 'l', 'd']);
    expect(a.items[0]).toMatchObject({ x: 0, y: 11 });
    expect(a.items[0].r).toBeUndefined();
    expect(a.items[0].slots).toEqual([{ who: ['p:1'] }, {}]);
    expect(a.items[1]).toMatchObject({ colour: 'red', slots: [{ who: ['p:3'] }] });
    expect(a.items[2].slots).toEqual([{ who: ['p:1', 'c:k'] }]);
    expect(a.items[3].slots).toBeUndefined();
    expect(c).toMatchObject({ id: 'r3', name: 'Στελέχη', items: [] });
    expect(c.room).toBeUndefined();
    const many = Array.from({ length: 250 }, (_, i) => ({ id: 'i' + i, k: 'col', x: 0, y: 0, w: 40, h: 40 }));
    expect(readRoomPlans([{ ...raw[3], items: many }])[0].items).toHaveLength(200);
  });
});

describe('look-ups', () => {
  it('finds, orders, names and counts', () => {
    const cadre = plan({ id: 'c', kind: 'c', room: undefined, name: 'Στελέχη Α' });
    const s = state({ roomPlans: [cadre, plan({ id: 'a', room: 5 }), plan({ id: 'b', room: 1 })] });
    expect(soldierPlans(s).map((p) => p.room)).toEqual([1, 5]);
    expect(cadrePlans(s)).toEqual([cadre]);
    expect(planOfRoom(s, 5)?.id).toBe('a');
    expect([planName(s, cadre), planName(s, plan())]).toEqual(['Στελέχη Α', 'Θάλαμος 3']);
    const p = peopled(plan(), [{ st: 'off' }, { st: 'hold', txt: 'Χ' }], [{ no: '1', st: 'off' }, { no: '2' }]);
    expect(countsOf(p)).toEqual({ beds: 1, lockers: 1, off: 1, hold: 1 });
  });
  it('cleanCopy keeps the drawing and «broken», drops people and kept places', () => {
    const p = peopled(
      plan(),
      [
        { who: ['p:1'], st: 'off' },
        { st: 'hold', txt: 'Χ' },
      ],
      [{ no: '1', who: ['c:k'] }, { no: '2' }],
    );
    const c = cleanCopy(p, ctx.newId);
    expect(c.id).not.toBe(p.id);
    expect(c.items.map((i) => i.id)).not.toContain('b');
    expect(c.items.map((i) => i.slots)).toEqual([
      [{ st: 'off' }, {}],
      [{ no: '1' }, { no: '2' }],
    ]);
    expect(p.items[0].slots![0].who).toEqual(['p:1']);
  });
});

describe('who counts', () => {
  const cadreList = [
    { id: 'k', active: true },
    { id: 'g', active: false },
  ] as Cadre[];
  const people = fakePeople(4).map((p, i) => ({ ...p, room: i === 1 ? 4 : 3, active: i !== 2 }));
  const live = liveWho({ people, cadreList });
  it('out of strength, deleted and moved men do not count', () => {
    const p = peopled(
      plan(),
      [{ who: ['p:1'] }, { who: ['p:2'] }],
      [{ who: ['p:2', 'p:3', 'p:99', 'c:k', 'c:g'] }, {}],
    );
    expect(live(p, p.items[0], 0)).toEqual(['p:1']);
    expect(live(p, p.items[0], 1)).toEqual([]);
    expect(live(p, p.items[1], 0)).toEqual(['p:2', 'c:k']);
    expect(live(p, p.items[1], 1)).toEqual([]);
  });
  it('a bed of στελέχη takes only cadre', () => {
    const p = peopled(
      plan({ kind: 'c', room: undefined }),
      [{ who: ['p:1'] }, { who: ['c:k'] }],
      [{ who: ['p:1'] }, {}],
    );
    expect([live(p, p.items[0], 0), live(p, p.items[0], 1), live(p, p.items[1], 0)]).toEqual([[], ['c:k'], ['p:1']]);
  });
});

describe('saveRoomPlan', () => {
  it('adds and replaces; the people come from the stored plan, never from the command', () => {
    const first = save(state(), full());
    expect(first.text).toBe('Κάτοψη «Θάλαμος 3»: νέα');
    expect(first.files).toEqual([]);
    expect(first.state.roomPlans![0].items.flatMap((i) => i.slots!.flatMap((x) => x.who ?? []))).toEqual([]);
    const s = { ...first.state, roomPlans: [full()] };
    const moved = { ...plan(), items: [bunk({ x: 100 }), locker()] };
    const r = save(s, peopled(moved, [{ who: ['p:5'] }, {}], [{ no: '1' }, { no: '2', who: ['p:6'] }]));
    expect(r.text).toBe('Κάτοψη «Θάλαμος 3»: άλλαξε');
    expect(r.state.roomPlans![0].items.map((i) => i.slots)).toEqual(full().items.map((i) => i.slots));
    expect(r.state.roomPlans![0].items[0].x).toBe(100);
    expect(save(r.state, r.state.roomPlans![0]).state).toBe(r.state);
  });
  it('a removed or smaller piece frees its people and the text says how many', () => {
    const s = state({ roomPlans: [full()] });
    const gone = save(s, plan({ items: [locker()] }));
    expect(gone.text).toBe('Κάτοψη «Θάλαμος 3»: άλλαξε, έφυγαν 2 άτομα από τα κρεβάτια');
    const single = save(s, plan({ items: [item('b', 'bed1', { no: '1' })] }));
    expect(single.text).toBe(
      'Κάτοψη «Θάλαμος 3»: άλλαξε, έφυγε 1 άτομο από τα κρεβάτια, έφυγαν 2 άτομα από τους φοριαμούς',
    );
    const swapped = save(s, plan({ items: [item('b', 'lock2', { slots: [{ no: '5' }, { no: '6' }] }), locker()] }));
    expect(swapped.state.roomPlans![0].items[0].slots!.some((x) => x.who)).toBe(false);
  });
  it('refuses with a Greek sentence', () => {
    const s = state({ roomPlans: [plan(), plan({ id: 'c', kind: 'c', room: undefined, name: 'Στελέχη Α' })] });
    const why = (o: Partial<RoomPlan>) => error(s, { t: 'saveRoomPlan', plan: plan({ id: 'x', room: 4, ...o }) });
    expect(why({})).toBe('');
    expect(why({ room: 99 })).toBe('Ο θάλαμος 99 δεν υπάρχει.');
    expect(why({ room: 3 })).toBe('Ο Θάλαμος 3 έχει ήδη κάτοψη.');
    expect(why({ kind: 'c', name: ' ' })).toContain('Γράψε όνομα');
    expect(why({ kind: 'c', name: 'α'.repeat(41) })).toContain('Γράψε όνομα');
    expect(why({ kind: 'c', name: 'στελεχη α' })).toBe('Υπάρχει ήδη θάλαμος «στελεχη α».');
    expect(why({ w: 100 })).toContain('1,50');
    expect(why({ items: [bunk({ x: 700 })] })).toBe('Ένα κομμάτι βγαίνει έξω από τον θάλαμο.');
    expect(why({ items: [bunk(), bunk()] })).toBe('Η κάτοψη δεν είναι σωστή.');
    expect(why({ items: [bunk({ no: '' })] })).toBe('Ένα κρεβάτι δεν έχει αριθμό.');
  });
});

describe('deleteRoomPlan and copyRoomPlan', () => {
  it('delete says who lost a place', () => {
    const r = run(state({ roomPlans: [full()] }), { t: 'deleteRoomPlan', id: 'r1' });
    expect(r.state.roomPlans).toEqual([]);
    expect(r.text).toBe(
      'Κάτοψη «Θάλαμος 3»: σβήστηκε, έφυγαν 2 άτομα από τα κρεβάτια, έφυγαν 2 άτομα από τους φοριαμούς',
    );
    expect(error(state(), { t: 'deleteRoomPlan', id: 'r1' })).toBe('Η κάτοψη δεν υπάρχει.');
  });
  it('copy replaces the plan of a room and adds the others, with no names', () => {
    const s = state({ roomPlans: [full(), { ...full(), id: 'r2', room: 5 }] });
    const r = run(s, { t: 'copyRoomPlan', id: 'r1', rooms: [6, 5, 3, 5] });
    expect(r.text).toBe(
      'Κάτοψη «Θάλαμος 3»: αντιγράφηκε σε Θάλαμος 5, Θάλαμος 6, έφυγαν 2 άτομα από τα κρεβάτια, έφυγαν 2 άτομα από τους φοριαμούς',
    );
    const list = r.state.roomPlans!;
    expect(list.map((p) => p.room)).toEqual([3, 5, 6]);
    expect(list[1].id).toBe('r2');
    expect(list[0]).toEqual(full());
    expect(list.slice(1).flatMap((p) => p.items.flatMap((i) => i.slots!.flatMap((x) => x.who ?? [])))).toEqual([]);
    expect(error(s, { t: 'copyRoomPlan', id: 'r1', rooms: [4, 99] })).toBe('Ο θάλαμος 99 δεν υπάρχει.');
    expect(error(s, { t: 'copyRoomPlan', id: 'r1', rooms: [3] })).toBe('Διάλεξε θαλάμους.');
  });
});

describe('the database', () => {
  it('the key is at the end, per entry, and of the people desk', () => {
    expect(KV_KEYS.slice(-6)).toEqual(['roomPlans', 'deskClash', 'paperLog', 'weaponPlans', 'wishes', 'apart']); // the desk clashes added after it
    expect([KV_ENTRIES.roomPlans, KV_DESK.roomPlans, AREA_OF_KV.roomPlans]).toEqual(['ids', 'people', 'people']);
  });
  it('an old database opens; round trip; one undo for each command', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'girp-'));
    let st = new Store(dir, WASM);
    await st.open();
    expect(st.state.roomPlans).toBeUndefined();
    const p1 = st.commit(save(st.state, plan()).state);
    const p2 = st.commit(run(st.state, { t: 'copyRoomPlan', id: 'r1', rooms: [4, 5] }).state);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(soldierPlans(st.state).map((p) => p.room)).toEqual([3, 4, 5]);
    expect(st.state.roomPlans![0]).toEqual(plan());
    const p3 = st.commit(run(st.state, { t: 'deleteRoomPlan', id: 'r1' }).state);
    st.revert(p3);
    expect(soldierPlans(st.state).map((p) => p.room)).toEqual([3, 4, 5]);
    st.revert(p2);
    expect(st.state.roomPlans).toEqual([plan()]);
    st.revert(p1);
    expect(st.state.roomPlans ?? []).toEqual([]);
    st.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
