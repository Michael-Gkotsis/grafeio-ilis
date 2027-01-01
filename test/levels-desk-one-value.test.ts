// Improvement 1, step 2: every desk ends with the same value of every record (a few seeds here; many in the slow tier).
import { describe, expect, it } from 'vitest';
import { act, runSeed, travel } from './support/desk-random';
import { makeWorld, round, settle } from './support/desk-sync-world';

const note = (id: string, text: string) => ({ id, text, at: '2026-12-16' });

describe('one final value on all desks', () => {
  it('two desks change the same note before they exchange', async () => {
    const w = await makeWorld();
    act(w.d2, (s) => ({ ...s, notes: [note('n1', 'Πέμπτη')] }));
    act(w.d3, (s) => ({ ...s, notes: [note('n1', 'Παρασκευή')] }));
    await settle(w);
    expect(travel(w.d2)).toEqual(travel(w.main));
    expect(travel(w.d3)).toEqual(travel(w.main));
  });

  it('an undo that puts a deleted note back in the middle does not cover the others', async () => {
    const w = await makeWorld();
    act(w.main, (s) => ({ ...s, notes: [note('a', '1'), note('b', '2'), note('c', '3')] }));
    await settle(w);
    act(w.d2, (s) => ({ ...s, notes: s.notes.filter((n) => n.id !== 'b') }));
    act(w.d3, (s) => ({ ...s, notes: s.notes.map((n) => (n.id === 'c' ? note('c', 'νέο') : n)) }));
    await round(w.d3, w.folder);
    await round(w.main, w.folder);
    // the note goes back to the MIDDLE of the list (an undo can do that)
    act(w.d2, (s) => ({ ...s, notes: [s.notes[0], note('b', '2'), ...s.notes.slice(1)] }));
    await settle(w);
    expect(w.main.store.state.notes.map((n) => n.text).sort()).toEqual(['1', '2', 'νέο']);
    expect(travel(w.d2)).toEqual(travel(w.main));
    expect(travel(w.d3)).toEqual(travel(w.main));
  });

  it.each([1, 2, 3, 4, 5, 6])('random days, seed %i', async (seed) => {
    const w = await runSeed(seed, { steps: 40 });
    expect(travel(w.d2)).toEqual(travel(w.main));
    expect(travel(w.d3)).toEqual(travel(w.main));
  });
});
