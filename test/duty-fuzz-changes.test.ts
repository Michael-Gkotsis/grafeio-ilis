// biome-ignore-all format: dense test, as the other ported duty tests
// Duty simulation (duty-sim): N soldiers, months of autofill day by day, as the sergeant does it. Checks the invariants
// (nobody in two seats, no rule broken silently, no empty seat that could be filled) and that the sharing stays fair:
// in the quiet simulation (same soldiers, no leaves) the differences are small; in the busy one (leaves, medical, Σ.Ι., posts,
// newcomers, people leaving, seats set by hand) everyone gets about their share. Only made-up names.
// One part of the duty-fuzz*.test.ts files (split so the parts run in parallel; same simulations and checks; the
// shared checks are in duty-fuzz-shared.ts). duty-sim numbers new services with one counter per module: idsFrom starts
// it where the single file had it before this part, so every simulation is the same as before the split.
import { beforeAll, describe, it, expect } from 'vitest';
import { BUSY, QUIET, blockOf, idsFrom, range, shareRatio, type SimEvent } from './duty-sim';
import { allIds, empties, invariants, sim, spread } from './duty-fuzz-shared';
import { postBy, postsOf } from '../src/shared/rules';
import { addDays } from '../src/shared/dates';
import type { Command } from '../src/shared/commands';
import type { Person, Phase } from '../src/shared/domain';

beforeAll(() => idsFrom(16));

// Changes in the middle of the period, as the sergeant makes them in Ρυθμίσεις (events of duty-sim): autofill goes on with the new data
describe('αλλαγές στη μέση της περιόδου: νέα υπηρεσία, ανενεργή, άτομα, βάρδιες, νέο έντυπο', () => {
  const GATE = (ph: Phase, n: number): SimEvent['cmd'] => ({ t: 'addBlock', phase: ph, name: 'ΠΥΛΗ', armed: true, n, hrs: '14:00 → 14:00' });
  const editN = (ph: Phase, name: string, n: number): SimEvent['cmd'] => s => { const b = blockOf(s, ph, name); return b ? { t: 'editBlock', phase: ph, id: b.id, name: b.name, n, hrs: {} } : null; };
  const editShift = (ph: Phase, shift: Extract<Command, { t: 'editBlock' }>['shift']): SimEvent['cmd'] => s => { const b = blockOf(s, ph, 'th'); return b ? { t: 'editBlock', phase: ph, id: b.id, name: b.name, n: b.posts.length, hrs: {}, shift } : null; };
  const patch = (ph: Phase, name: string, p: { hidden?: boolean; armed?: boolean }): SimEvent['cmd'] => s => { const b = blockOf(s, ph, name); return b ? { t: 'setBlock', phase: ph, id: b.id, patch: p } : null; };
  // fills the next days in advance (as when the sergeant has already made the week's schedule)
  const ahead = (at: number, days: number): SimEvent[] => Array.from({ length: days }, (_, i) => ({ at, cmd: ({ t: 'autofill', date: addDays(simDay(at), i + 1) }) as const }));
  const START = '2026-10-01'; const simDay = (i: number) => addDays(START, i);
  const hideMg = (ph: Phase, hidden: boolean): SimEvent['cmd'] => ({ t: 'setBlock', phase: ph, id: 'mg', patch: { hidden } });
  const L: Record<string, (ph: Phase) => SimEvent[]> = {
    addMid: ph => [{ at: 30, cmd: GATE(ph, 2) }, { at: 45, cmd: { t: 'addBlock', phase: ph, name: 'ΠΕΡΙΠΟΛΟΣ', armed: false, n: 1, hrs: '18:00 → 22:00' } }],
    addHideShow: ph => [{ at: 20, cmd: GATE(ph, 2) }, { at: 50, cmd: patch(ph, 'ΠΥΛΗ', { hidden: true }) }, { at: 70, cmd: patch(ph, 'ΠΥΛΗ', { hidden: false }) }],
    resize: ph => [{ at: 0, cmd: GATE(ph, 2) }, { at: 30, cmd: editN(ph, 'ΠΥΛΗ', 4) }, ...ahead(59, 5), { at: 60, cmd: editN(ph, 'ΠΥΛΗ', 1) }],
    hideStd: ph => [{ at: 30, cmd: hideMg(ph, true) }, { at: 60, cmd: hideMg(ph, false) }],
    shifts: ph => [{ at: 30, cmd: editShift(ph, { every: 180 }) },
      { at: 60, cmd: editShift(ph, { every: 120, list: [{ from: '14:00', to: '18:00', n: 0 }, { from: '18:00', to: '22:00', n: 1 }, { from: '22:00', to: '02:00', n: 2 }, { from: '02:00', to: '06:00', n: 3 }, { from: '06:00', to: '14:00', n: 0 }] }) },
      { at: 80, cmd: editShift(ph, null) }],
    armedFlip: ph => [{ at: 0, cmd: { t: 'addBlock', phase: ph, name: 'ΠΕΡΙΠΟΛΟΣ', armed: false, n: 2, hrs: '18:00 → 22:00' } }, { at: 40, cmd: patch(ph, 'ΠΕΡΙΠΟΛΟΣ', { armed: true }) }],
    newPhase: ph => [{ at: 30, cmd: { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: ph } }, { at: 31, cmd: s => ({ t: 'setPhase', phase: s.settings.phases![0].id }) },
      { at: 32, cmd: s => ({ t: 'addBlock', phase: s.settings.phases![0].id, name: 'ΠΥΛΗ', armed: true, n: 3, hrs: '14:00 → 14:00' }) }, { at: 60, cmd: { t: 'setPhase', phase: ph } }]
  };
  // all together: a new 3-person service, 1 person, inactive (with the kitchen duty) and active again
  const COMBINED = (ph: Phase): SimEvent[] => [{ at: 20, cmd: GATE(ph, 3) }, ...ahead(34, 4), { at: 35, cmd: editN(ph, 'ΠΥΛΗ', 1) }, { at: 50, cmd: patch(ph, 'ΠΥΛΗ', { hidden: true }) }, { at: 50, cmd: hideMg(ph, true) },
    { at: 70, cmd: patch(ph, 'ΠΥΛΗ', { hidden: false }) }, { at: 70, cmd: hideMg(ph, false) }];

  // [name, form, people, how many commands were applied]
  const CASES: [string, 'sven' | 'spen', number, number][] = [
    ['addMid', 'sven', 60, 2], ['addHideShow', 'spen', 60, 3], ['resize', 'sven', 100, 8], ['hideStd', 'spen', 60, 2],
    ['shifts', 'sven', 60, 3], ['armedFlip', 'spen', 60, 2], ['newPhase', 'sven', 60, 4]
  ];
  for (const [name, ph, n, cmds] of CASES) it(`${name}, ${ph === 'sven' ? 'ΣΒΕΝ' : 'ΣΠΕΝ'}, ${n} άτομα, ήσυχη`, () => {
    const m = sim({ seed: 1, n, days: 91, phase: ph, noise: QUIET, events: L[name](ph) });
    expect(m.events.length).toBe(cmds);
    invariants(m);                       // also: no automatic seat in a service that did not exist or was inactive that day
    const sp = spread(m, allIds(m));
    expect(sp.total).toBeLessThanOrEqual(2);
    expect(sp.hol).toBeLessThanOrEqual(1);
    // the user's own services are shared out too
    const own = new Map(allIds(m).map(id => [id, 0]));
    for (const d of m.days) for (const [k, pid] of Object.entries(m.s.guards[d] || {})) if (postBy(m.s, k)?.kind === 'other') own.set(pid, (own.get(pid) || 0) + 1);
    expect(range([...own.values()])).toBeLessThanOrEqual(4);
    expect(empties(m)).toBe(0);
    if (name === 'resize') {
      // fewer people (4 → 1): what had been filled in advance for tomorrow on in the seats that were hidden was removed, it did not stay invisible
      const vis = new Set(postsOf(m.s.settings).map(x => x.k));
      const gate = blockOf(m.s, ph, 'ΠΥΛΗ')!; const hidden = gate.posts.filter(x => !vis.has(x.k)).map(x => x.k);
      expect(hidden.length).toBe(3);
      for (let i = 61; i < m.days.length; i++) for (const k of hidden) expect([m.days[i], k, (m.s.guards[m.days[i]] || {})[k]]).toEqual([m.days[i], k, undefined]);
      expect(m.days.slice(61, 66).some(d => Object.keys(m.s.guards[d] || {}).some(k => vis.has(k) && k.startsWith(gate.id)))).toBe(true);   // the first seat stays
    }
  });

  // busy (leaves, medical, Σ.Ι., newcomers, seats set by hand): all together. Without «Αυστηρά Άοπλοι» everyone gets about their
  // share; with it the unarmed get more, and no armed soldier takes their seat while an unarmed one is free
  for (const [ph, n, strict] of [['sven', 100, true], ['spen', 100, true], ['sven', 100, false], ['spen', 100, false]] as ['sven' | 'spen', number, boolean][]) it(`όλα μαζί, ${ph === 'sven' ? 'ΣΒΕΝ' : 'ΣΠΕΝ'}, ${n} άτομα, φορτωμένη ${strict ? 'με' : 'χωρίς'} Αυστηρά Άοπλοι`, () => {
    const m = sim({ seed: 2, n, days: 91, phase: ph, noise: BUSY, rules: { strictUnarmed: strict }, events: COMBINED(ph) });
    expect(m.events.length).toBe(10);
    invariants(m);
    const clean = (p: Person) => !m.left.has(p.id) && !p.offDays && !p.skips && !m.s.caps[p.id] && !p.post;
    const plain = shareRatio(m, p => p.si === 'Ι1' && !m.joined.has(p.id) && clean(p));
    const unarmed = shareRatio(m, p => (p.si === 'Ι3 ΧΩΡΙΣ ΟΠΛΟ' || p.si === 'Ι4') && clean(p));
    const fresh = shareRatio(m, p => m.joined.has(p.id));
    expect(unarmed.n).toBeGreaterThanOrEqual(3);
    if (strict) {
      expect(m.strictMiss).toEqual([]); expect(unarmed.ratio).toBeGreaterThan(1.3);
      const freshArmed = shareRatio(m, p => m.joined.has(p.id) && p.si === 'Ι1');   // the new unarmed ones do more too
      for (const r of [plain, freshArmed]) { expect(r.ratio).toBeGreaterThanOrEqual(0.6); expect(r.ratio).toBeLessThanOrEqual(1.25); }
    } else for (const r of [plain, unarmed, fresh]) { expect(r.ratio).toBeGreaterThanOrEqual(0.85); expect(r.ratio).toBeLessThanOrEqual(1.15); }
  });
});
