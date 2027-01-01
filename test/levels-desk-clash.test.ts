// Improvement 1, step 2: the main desk notes a record two desks changed; «Εντάξει» and «Βάλε του …»; the words of the card.
import { describe, expect, it } from 'vitest';
import { clashGuard, setDeskOrg } from '../src/main/app/deskGuard';
import { CLASH_MAX, CLASH_VALUE_MAX, addClashes, readClashes, type DeskClash } from '../src/core/org';
import { canTake } from '../src/core/org/deskClash';
import { clashWords, ofDesk } from '../src/core/org/clashWords';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { act, travel, undo } from './support/desk-random';
import { makeWorld, orgFor, settle, type Pc, type World } from './support/desk-sync-world';

const DAY = '2026-12-16';
const note = (id: string, text: string) => ({ id, text, at: DAY });
let ids = 0;
const run = (pc: Pc, cmd: Command): void =>
  act(pc, (s) => apply(s, cmd, { today: DAY, newId: () => 'x' + ids++ }).state);
const clashes = (pc: Pc): DeskClash[] => pc.store.state.deskClash ?? [];
const open = (pc: Pc): DeskClash[] => clashes(pc).filter((c) => !c.seen);

/** Both desks change the note `n1` before they exchange; d2 reaches main last, so its text wins. */
async function twoNotes(): Promise<World> {
  const w = await makeWorld();
  act(w.main, (s) => ({ ...s, notes: [note('n1', 'Δευτέρα')] }));
  await settle(w);
  act(w.d3, (s) => ({ ...s, notes: [note('n1', 'Πέμπτη 10:00')] }));
  act(w.d2, (s) => ({ ...s, notes: [note('n1', 'Παρασκευή 10:00')] }));
  await settle(w);
  await settle(w);
  return w;
}

describe('the clash record', () => {
  it('is noted once, by the main desk, with both values, and every desk has it', async () => {
    const w = await twoNotes();
    expect(open(w.main)).toHaveLength(1);
    const [c] = open(w.main);
    const inForce = w.main.store.state.notes[0].text;
    expect(JSON.parse(c.win as string).text).toBe(inForce);
    expect(JSON.parse(c.lose as string).text).not.toBe(inForce);
    expect([c.desk, c.other].sort()).toEqual(['d2', 'd3']);
    expect(c.key).toBe('kv|notes|n1');
    expect(open(w.d2)).toEqual(open(w.main));
    expect(open(w.d3)).toEqual(open(w.main));
  });

  it('is not noted for a change made after seeing the other one, for other records or for the same value', async () => {
    const w = await makeWorld();
    act(w.d2, (s) => ({ ...s, notes: [note('n1', 'α')] }));
    await settle(w);
    act(w.d3, (s) => ({ ...s, notes: [note('n1', 'β')] }));
    await settle(w);
    act(w.d2, (s) => ({ ...s, notes: [...s.notes, note('n2', 'γ')] }));
    act(w.d3, (s) => ({ ...s, notes: [...s.notes, note('n3', 'δ')] }));
    await settle(w);
    act(w.d2, (s) => ({ ...s, notes: s.notes.map((n) => (n.id === 'n1' ? note('n1', 'ίδιο') : n)) }));
    act(w.d3, (s) => ({ ...s, notes: s.notes.map((n) => (n.id === 'n1' ? note('n1', 'ίδιο') : n)) }));
    await settle(w);
    expect(clashes(w.main)).toEqual([]);
  });

  it('«Εντάξει» marks it seen on every desk, and one undo brings it back', async () => {
    const w = await twoNotes();
    run(w.d3, { t: 'clashSeen', id: open(w.d3)[0].id });
    expect(open(w.d3)).toEqual([]);
    undo(w.d3);
    expect(open(w.d3)).toHaveLength(1);
    run(w.d3, { t: 'clashSeen', id: open(w.d3)[0].id });
    await settle(w);
    expect(open(w.main)).toEqual([]);
    expect(open(w.d2)).toEqual([]);
  });

  it('«Βάλε του …» writes the covered value as a normal change that reaches every desk, with no new clash', async () => {
    const w = await twoNotes();
    const [c] = open(w.d2);
    const lost = JSON.parse(c.lose as string).text;
    run(w.d2, { t: 'clashTake', id: c.id });
    expect(w.d2.store.state.notes[0].text).toBe(lost);
    expect(open(w.d2)).toEqual([]);
    await settle(w);
    expect(w.main.store.state.notes[0].text).toBe(lost);
    expect(open(w.main)).toEqual([]);
    expect(travel(w.d3)).toEqual(travel(w.main));
  });

  it('«Βάλε του …» is refused when the record changed again', async () => {
    const w = await twoNotes();
    act(w.d2, (s) => ({ ...s, notes: [note('n1', 'Σάββατο')] }));
    expect(() => run(w.d2, { t: 'clashTake', id: open(w.d2)[0].id })).toThrow(/άλλαξε πάλι/);
    expect(w.d2.store.state.notes[0].text).toBe('Σάββατο');
  });

  it('a seat, a soldier and a setting two desks changed go back too', async () => {
    const w = await makeWorld();
    const areas = (id: string) => w.main.org.desks?.find((d) => d.id === id)?.areas;
    expect(areas('d3')).toEqual(['duty']);
    act(w.main, (s) => ({ ...s, guards: { [DAY]: { a: 1 } as never } }));
    await settle(w);
    act(w.main, (s) => ({ ...s, guards: { [DAY]: { a: 2 } as never } }));
    act(w.d3, (s) => ({ ...s, guards: { [DAY]: { a: 3 } as never } }));
    await settle(w);
    const [c] = open(w.main);
    expect(c.key).toBe('guard|' + DAY);
    expect(c.area).toBe('duty');
    run(w.d3, { t: 'clashTake', id: c.id });
    await settle(w);
    expect(w.main.store.state.guards[DAY]).toEqual({ a: 2 });
    expect(travel(w.d2)).toEqual(travel(w.main));
  });

  it('a desk that does not own the area cannot put the other value', async () => {
    const w = await twoNotes();
    const c: DeskClash = { ...open(w.d2)[0], id: 'g', key: 'guard|' + DAY, area: 'duty' };
    const state = { ...w.d2.store.state, deskClash: [c] };
    setDeskOrg(orgFor('d2'));
    expect(clashGuard({ t: 'clashTake', id: 'g' }, state)).toMatch(/3ο Γραφείο/);
    expect(clashGuard({ t: 'clashSeen', id: 'g' }, state)).toBeNull();
    setDeskOrg(orgFor('d3'));
    expect(clashGuard({ t: 'clashTake', id: 'g' }, state)).toBeNull();
    setDeskOrg(null);
  });
});

const clash = (key: string, win: unknown, lose: unknown, over: Partial<DeskClash> = {}): DeskClash => ({
  id: 'c',
  key,
  area: 'any',
  desk: 'd2',
  other: 'd3',
  at: DAY + 'T10:00',
  win: win === undefined ? null : JSON.stringify(win),
  lose: lose === undefined ? null : JSON.stringify(lose),
  ...over,
});

describe('the words of a clash', () => {
  const s: AppState = fakeState(3);
  const p = s.people[0];
  const name = `${p.rank} ${p.last} ${p.first[0]}.`;

  it('a note shows both texts', () => {
    const w = clashWords(clash('kv|notes|n1', note('n1', 'Παρασκευή'), note('n1', 'Πέμπτη')), s);
    expect(w).toEqual({ kind: 'Σημείωση', what: '', win: 'Παρασκευή', lose: 'Πέμπτη' });
    expect(clashWords(clash('kv|notes|n1', note('n1', 'Α'), undefined), s).lose).toBe('Σβήστηκε');
  });

  it('an own field shows the soldier, the field and both values', () => {
    const field = (v: string) => ({
      id: 'f1',
      name: 'Δίπλωμα',
      kind: 'text',
      who: 'p',
      desk: 'main',
      vals: { ['p:' + p.id]: v },
    });
    const w = clashWords(clash('kv|ownFields|f1', field('Γ'), field('Β')), s);
    expect(w).toEqual({ kind: 'Δικό μου πεδίο', what: `${name} · Δίπλωμα`, win: 'Γ', lose: 'Β' });
  });

  it('a soldier shows the field with its label, a status its type and days, a seat the day and the names', () => {
    expect(clashWords(clash('person|' + p.id, { ...p, room: 3 }, { ...p, room: 5 }), s)).toEqual({
      kind: 'Στρατιώτης',
      what: name,
      win: 'Θάλαμος: 3',
      lose: 'Θάλαμος: 5',
    });
    const st = (to: string) => ({ id: 's1', pid: p.id, type: 'LEAVE', from: DAY, to });
    const w = clashWords(clash('status|s1', st('2026-12-18'), st('2026-12-16')), s);
    expect(w.what).toBe(name);
    expect(w.win).toContain('16/12/2026 – 18/12/2026 · 3 μέρες');
    expect(w.lose).toMatch(/16\/12\/2026$/);
    const g = clashWords(clash('guard|' + DAY, { nope: p.id }, {}), s);
    expect(g.kind).toBe('Υπηρεσία');
    expect(g.what).toContain('16/12/2026');
    expect([g.win, g.lose]).toEqual([name, 'Κενή θέση']);
  });

  it('a setting is named by its label, a view by its name, anything else by its area', () => {
    const u = clashWords(clash('kv|settings|unitName', '2ος Λόχος', '3ος Λόχος'), s);
    expect(u).toEqual({ kind: 'Ρύθμιση', what: 'Όνομα μονάδας', win: '2ος Λόχος', lose: '3ος Λόχος' });
    const v = clashWords(
      clash('kv|tableViews|v1', { id: 'v1', name: 'Άδειες', def: 1 }, { id: 'v1', name: 'Άδειες', def: 2 }),
      s,
    );
    expect(v.what).toBe('Άδειες');
    expect(v.win).not.toBe(v.lose);
    const o = clashWords(clash('kv|assets|a1', { id: 'a1' }, { id: 'a1', x: 1 }, { area: 'assets' }), s);
    expect(o).toEqual({ kind: 'Υλικό', what: '', win: 'Η νεότερη αλλαγή', lose: 'Η άλλη αλλαγή' });
    expect(JSON.stringify([u, v, o])).not.toMatch(/\{\\"|n1|v1"|a1/);
  });

  it('names a desk in the genitive', () => {
    expect(ofDesk('3ο Γραφείο')).toBe('του 3ου Γραφείου');
    expect(ofDesk('Κίνηση')).toBe('του γραφείου «Κίνηση»');
  });
});

describe('the list of clashes', () => {
  it('reads only clashes and keeps at most 50, the seen ones going first', () => {
    expect(readClashes([{ id: 'a' }, 5, null])).toEqual([]);
    expect(readClashes('x')).toEqual([]);
    const many = Array.from({ length: CLASH_MAX }, (_, i) => clash('kv|notes|' + i, 'a', 'b', { id: 'c' + i }));
    many[10] = { ...many[10], seen: true };
    const next = addClashes(many, [clash('kv|notes|new', 'a', 'b', { id: 'new' })]);
    expect(next).toHaveLength(CLASH_MAX);
    expect(next.some((c) => c.id === 'c10')).toBe(false);
  });

  it('a long value is not kept, and then only «Εντάξει» is offered', async () => {
    const w = await makeWorld();
    act(w.d2, (s) => ({ ...s, notes: [note('n1', 'α'.repeat(CLASH_VALUE_MAX))] }));
    act(w.d3, (s) => ({ ...s, notes: [note('n1', 'β')] }));
    await settle(w);
    const [c] = open(w.main);
    expect([c.big, c.win, c.lose]).toEqual([true, null, null]);
    expect(canTake(c)).toBe(false);
    expect(() => run(w.main, { t: 'clashTake', id: c.id })).toThrow();
  });
});
