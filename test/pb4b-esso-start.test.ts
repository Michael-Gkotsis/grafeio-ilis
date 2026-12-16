// biome-ignore-all format: dense test code, one line per check
// PB.4b: main checks what the wizard sends (typed rows, rooms, beds) and applies the rooms BEFORE `importPeople`.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeState } from './fixtures';

const calls: unknown[] = [];
const commits: unknown[] = [];
vi.mock('../src/main/app/state', () => ({ store: { state: { people: [] as unknown[] }, commit: (s: unknown) => commits.push(s) } }));
vi.mock('../src/main/app/bindings', () => ({ srcMeta: { allow() {} } }));
vi.mock('../src/main/features/commands', () => ({ runCmd: (c: unknown) => { calls.push(c); return { ok: true }; } }));

const mod = () => import('../src/main/features/esso/startParts');
const E = { s: 'Β' as const, y: 2027 };
beforeEach(() => { calls.length = 0; commits.length = 0; });

describe('main side of the typed rows, rooms and beds', () => {
  it('the typed rows go in through importPeople, the command of the Excel rows, with the rooms applied first', async () => {
    const { importTyped } = await mod();
    const warn = importTyped({ esso: E, archiveRoot: 'x', rows: [{ last: 'Παπάς', first: 'Νίκος', asm: '1 2', room: 2 }, { first: 'Χωρίς' }, 'junk'] as never, rooms: { 0: 5, 9: 3 } }, E, 0);
    expect(warn).toEqual([]);
    expect(calls).toHaveLength(1);
    const c = calls[0] as { t: string; rows: { last: string; room: number | null; asm: string; essos: string }[]; deactivateMissing: boolean };
    expect(c.t).toBe('importPeople');
    expect(c.rows).toHaveLength(1);
    expect(c.rows[0]).toMatchObject({ last: 'ΠΑΠΑΣ', room: 5, asm: '12', essos: '2027 Β΄' });
    expect(c.deactivateMissing).toBe(true);
    expect(commits).toHaveLength(1); // markNewMen: the arrival day of the new men
  });
  it('with men who stay nobody is put out; with no rows nothing is imported', async () => {
    const { importTyped } = await mod();
    importTyped({ esso: E, archiveRoot: 'x', rows: [{ last: 'Α' }] as never }, E, 3);
    expect((calls[0] as { deactivateMissing: boolean }).deactivateMissing).toBe(false);
    calls.length = 0;
    expect(importTyped({ esso: E, archiveRoot: 'x' }, E, 0)).toEqual([]);
    expect(importTyped({ esso: E, archiveRoot: 'x', rows: 'x' as never }, E, 0)).toEqual([]);
    expect(calls).toHaveLength(0);
  });
  it('the rooms are applied to the rows of a file too, and only valid ones', async () => {
    const { roomRows } = await mod();
    const rows = [{ last: 'Α', room: null }, { last: 'Β', room: 4 }] as never[];
    expect(roomRows(rows, { rooms: { 0: 2, 1: 0 } }).map((r: { room: number | null }) => r.room)).toEqual([2, 4]);
    expect(roomRows(rows, {})).toEqual(rows);
  });
  it('the bed limits are cleaned to the rooms of the unit; missing stays missing', async () => {
    const { bedsOf, rosterNameOf } = await mod();
    const prev = fakeState(1);
    prev.settings = { ...prev.settings, rooms: { n: 3, per: 2 } };
    expect(bedsOf({ beds: { 1: 5, 4: 9, 2: -3, x: 1 } }, prev)).toEqual({ '1': 5 });
    expect(bedsOf({}, prev)).toBeUndefined();
    expect(bedsOf({ beds: 'x' as never }, prev)).toEqual({});
    expect(rosterNameOf({ rosterName: 'x'.repeat(200) })).toHaveLength(120);
    expect(rosterNameOf({})).toBeUndefined();
  });
});
