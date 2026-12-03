// biome-ignore-all format: ported from main #436 as it is (dense lines); the checks are the same
// Ανταλλαγή υπηρεσιών (7b): εντολή swapDuties και σχέδιο swapPlan (core/duty/swapDuties.ts)
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/shared/db/store';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { dutyStats, guardUnavailable, isHol, monthDuties } from '../src/shared/rules';
import { swapPlan } from '../src/core/duty/swapDuties';
import { blockWhy, cellOf, planLines, seatTxt } from '../src/renderer/widgets/swap-duties/model/view';
import { fakeState } from './fixtures';

const T = '2026-11-20'; const WED = '2026-12-02', SUN = '2026-12-06', MON = '2026-12-07';
let seq = 0;
const exec = (s: AppState, c: Command, today = T) => apply(s, c, { today, newId: () => 'w' + ++seq });
const run = (s: AppState, c: Command, today = T) => exec(s, c, today).state;
// 3, 4, 5 με υπηρεσία: Τετ Θ1α (3), Κυρ Θ3β (4), Τετ Μ1 (5)
const base = (): AppState => {
  const s = fakeState(20);
  return { ...s, people: s.people.map(p => ({ ...p, post: null, si: 'Ι1' })), guards: { [WED]: { th1: 3, mg1: 5 }, [SUN]: { th7: 4 } } };
};
const A = (k?: string) => ({ pid: 3, date: WED, ...(k ? { k } : {}) });

describe('Ανταλλαγή υπηρεσιών: περιπτώσεις', () => {
  it('(α) ίδια μέρα: ανταλλάσσουν θέσεις', () => {
    const s = run(base(), { t: 'swapDuties', a: A('th1'), b: { pid: 5, date: WED, k: 'mg1' } });
    expect(s.guards[WED]).toEqual({ th1: 5, mg1: 3 });
  });
  it('(α) άλλη μέρα: ο καθένας παίρνει τη θέση του άλλου εκείνη τη μέρα', () => {
    const s = run(base(), { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' } });
    expect(s.guards[WED]).toEqual({ th1: 4, mg1: 5 }); expect(s.guards[SUN]).toEqual({ th7: 3 });
  });
  it('(β) υπηρεσία + κενό κελί της ίδιας μέρας: περνά στον άλλον', () => {
    const s = run(base(), { t: 'swapDuties', a: A('th1'), b: { pid: 8, date: WED } });
    expect(s.guards[WED]).toEqual({ th1: 8, mg1: 5 });
    // και ανάποδα (πρώτο το κενό κελί)
    expect(run(base(), { t: 'swapDuties', a: { pid: 8, date: WED }, b: A('th1') }).guards[WED].th1).toBe(8);
  });
  it('απορρίπτεται: ίδιος στρατιώτης, και τα δύο κενά, κενό σε άλλη μέρα, θέση που δεν υπάρχει, θέση που δεν είναι δική του', () => {
    const s = base();
    expect(() => run(s, { t: 'swapDuties', a: A('th1'), b: { pid: 3, date: SUN } })).toThrow(/διαφορετικούς/);
    expect(() => run(s, { t: 'swapDuties', a: { pid: 3, date: MON }, b: { pid: 8, date: MON } })).toThrow(/δεν έχει υπηρεσία/);
    expect(() => run(s, { t: 'swapDuties', a: A('th1'), b: { pid: 8, date: SUN } })).toThrow(/ίδια μέρα/);
    expect(() => run(s, { t: 'swapDuties', a: A('zz9'), b: { pid: 8, date: WED } })).toThrow(/δεν υπάρχει/);
    expect(() => run(s, { t: 'swapDuties', a: A('mg1'), b: { pid: 8, date: WED } })).toThrow(/δεν έχει πια/);
    // θέση υπηρεσίας εκτός ημερομηνιών εκείνη τη μέρα
    const d = { ...s, settings: { ...s.settings, blocks: s.settings.blocks.map(b => (b.id === 'th' ? { ...b, to: '2026-12-01' } : b)) } };
    expect(() => run(d, { t: 'swapDuties', a: A('th1'), b: { pid: 8, date: WED } })).toThrow(/δεν υπάρχει/);
  });
});

describe('Ανταλλαγή υπηρεσιών: κανόνες', () => {
  it('σπάει κανόνας (άδεια): θέλει αιτία· με force περνά και η αιτία μπαίνει στο ιστορικό', () => {
    const s = run(base(), { t: 'declare', cmd: { type: 'LEAVE', pids: [4], from: WED, to: WED } });
    expect(() => run(s, { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' } })).toThrow(/Δεν γίνεται η ανταλλαγή/);
    const r = exec(s, { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' }, force: 'εντολή λοχία' });
    expect(r.state.guards[WED].th1).toBe(4); expect(r.text).toMatch(/εντολή λοχία/);
  });
  it('ανάπαυση: ισχύει στη νέα μέρα του καθενός', () => {
    // ο 5 έχει Τετ· ο 4 Κυρ. Ο 4 παίρνει Τετ, ο 3 παίρνει Κυρ: ο 3 δεν έχει άλλη υπηρεσία κοντά → καθαρά
    const s = base();
    const pl = swapPlan({ ...s, guards: { ...s.guards, [addD(SUN, 1)]: { mg1: 3 } } }, { pid: 3, date: WED, k: 'th1' }, { pid: 4, date: SUN, k: 'th7' }, T);
    expect(pl.soft.join()).toMatch(/ανάπαυση/);   // ο 3 στην Κυριακή έχει υπηρεσία Δευτέρα
  });
  it('δύο υπηρεσίες την ίδια μέρα: το (β) σε στρατιώτη που έχει ήδη υπηρεσία', () => {
    const s = base();
    const r = swapPlan(s, A('th1'), { pid: 5, date: WED }, T);   // ο 5 έχει mg1 τη Τετ: «κενό κελί» χωρίς θέση → 2η υπηρεσία (ενημέρωση)
    expect(r.hard).toBeNull();
  });
  it('Σ.Ι. ΑΟΠΛΟ σε ένοπλη θέση θέλει αιτία· ο στρατιώτης με Σ.Ι. Ι1 δεν έχει πρόβλημα', () => {
    const s0 = base(); const s: AppState = { ...s0, people: s0.people.map(p => (p.id === 4 ? { ...p, si: 'Ι3 ΑΟΠΛΟ' } : p)), settings: { ...s0.settings, blocks: s0.settings.blocks.map(b => (b.id === 'th' ? { ...b, armed: true } : b)) } };
    expect(guardUnavailable(s, WED, 4, 'th1')).toBeTruthy();
    expect(() => run(s, { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' } })).toThrow(/Δεν γίνεται η ανταλλαγή/);
    // με PostDef.unarmed η θέση είναι άοπλη: περνά
    const u = run(s, { t: 'editBlock', phase: 'sven', id: 'th', name: '', hrs: {}, unarmed: ['th1'] });
    expect(guardUnavailable(u, WED, 4, 'th1')).toBeNull();
    expect(() => run(u, { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' } })).not.toThrow(/Σ\.Ι\./);
  });
  it('όριο υπηρεσιών: ο παραλήπτης που θα ξεπεράσει το όριο μήνα θέλει αιτία', () => {
    const s0 = base(); const s: AppState = { ...s0, rules: { ...s0.rules, dutyMax: 1, dutyMaxPer: 'month' }, guards: { ...s0.guards, '2026-12-10': { th1: 8 } } };
    const pl = swapPlan(s, A('th1'), { pid: 8, date: '2026-12-10', k: 'th1' }, T);
    expect(pl.soft.length).toBe(0);   // ο 3 και ο 8 ανταλλάσσουν, έχουν 1 ο καθένας
    const pl2 = swapPlan(s, A('th1'), { pid: 8, date: WED }, T);   // (β): ο 8 θα έχει 2 στον μήνα
    expect(pl2.soft.join()).toMatch(/όριο/i);
  });
  it('μέρα που πέρασε: θέλει ξεκλείδωμα (unlock)', () => {
    const cmd = { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' } } as const;
    expect(() => run(base(), cmd, '2026-12-03')).toThrow(/ξεκλείδωσέ/);
    expect(run(base(), { ...cmd, unlock: true }, '2026-12-03').guards[WED].th1).toBe(4);
  });
});

const addD = (d: string, n: number) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

describe('Ανταλλαγή υπηρεσιών: μετρητές, «Μετρά για 1», αναίρεση', () => {
  it('αργίες: ο ένας παίρνει Κυριακή (+1), ο άλλος τη χάνει (−1)', () => {
    expect(isHol(base().settings, SUN)).toBe(true); expect(isHol(base().settings, WED)).toBe(false);
    const s = base(); const pl = swapPlan(s, A('th1'), { pid: 4, date: SUN, k: 'th7' }, T);
    expect(pl.hol).toEqual([{ pid: 3, before: 0, after: 1 }, { pid: 4, before: 1, after: 0 }]);
    const r = run(s, { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' } });
    expect(dutyStats(r).get(3)!.hol).toBe(1); expect(dutyStats(r).get(4)!.hol).toBe(0);
    expect(pl.month).toEqual([]);   // το ίδιο σύνολο μήνα
  });
  it('(β): το σύνολο μήνα αλλάζει για τους δύο', () => {
    const pl = swapPlan(base(), A('th1'), { pid: 8, date: WED }, T);
    expect(pl.month).toEqual([{ pid: 3, ym: '2026-12', before: 1, after: 0 }, { pid: 8, ym: '2026-12', before: 0, after: 1 }]);
  });
  it('«Μετρά για 1»: όποιος αλλάζει αριθμό υπηρεσιών στη μέρα χάνει την απάντηση· όποιος μένει με τον ίδιο την κρατά', () => {
    const b0 = base();   // μονάδα: 2 υπηρεσίες την ίδια μέρα επιτρέπονται
    let s: AppState = { ...b0, settings: { ...b0.settings, mode: 'unit' }, rules: { ...b0.rules, twoPerDay: 'free', twoGap: 0 }, guards: { [WED]: { th1: 3, mg1: 3, th2: 5 }, [SUN]: { th7: 4 } } };
    s = run(s, { t: 'setDutyOnce', date: WED, who: '3', once: true }); s = run(s, { t: 'setDutyOnce', date: WED, who: '5', once: true });
    expect(monthDuties(s, WED, 3, undefined, true)).toBe(1);
    // (β): ο 3 δίνει th1 σε κενό κελί του 8 → ο 3 έχει 1 υπηρεσία, η απάντησή του σβήνεται· ο 5 δεν άλλαξε
    const r = run(s, { t: 'swapDuties', a: A('th1'), b: { pid: 8, date: WED }, force: 'δοκιμή' });
    expect(r.dutyOnce?.[WED]).toEqual(['5']);
    // (α) ίδια μέρα: ίδιος αριθμός υπηρεσιών, οι απαντήσεις μένουν
    const r2 = run(s, { t: 'swapDuties', a: A('th1'), b: { pid: 5, date: WED, k: 'th2' }, force: 'δοκιμή' });
    expect(r2.dutyOnce?.[WED]).toEqual(['3', '5']);
    // ο παραλήπτης (8) που θα έχει 2 υπηρεσίες: χωρίς απάντηση μετρά 2 (η οθόνη ρωτά μετά)
    const r3 = run({ ...r, guards: { ...r.guards, [WED]: { ...r.guards[WED], th4: 8 } } }, { t: 'swapDuties', a: { pid: 8, date: WED, k: 'th4' }, b: { pid: 6, date: WED }, force: 'δοκιμή' });
    expect(r3.guards[WED].th4).toBe(6);
  });
  it('μία αναίρεση γυρίζει ακριβώς την προηγούμενη κατάσταση (patch)', () => {
    const s = base(); const r = exec(s, { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' } });
    expect(r.text).toMatch(/Ανταλλαγή υπηρεσιών/); expect(r.text).toContain('02/12'); expect(r.text).toContain('06/12');
    for (const p of s.people.filter(x => [3, 4].includes(x.id))) expect(r.text).toContain(p.last);
    expect(r.state.guards).not.toEqual(s.guards); expect(s.guards[WED].th1).toBe(3);   // η αρχική κατάσταση δεν αλλάζει (καθαρή συνάρτηση)
    expect(r.state).toEqual({ ...s, guards: r.state.guards });   // αλλάζουν μόνο οι υπηρεσίες
    expect(r.files).toEqual(['Υπηρεσίες 02/12', 'Υπηρεσίες 06/12', 'Έλεγχος υπηρεσιών']);
  });
  it('στη βάση: μία αναίρεση γυρίζει υπηρεσίες και «Μετρά για 1» ακριβώς όπως ήταν', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gipl-'));
    const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
    const st = new Store(dir, WASM); await st.open();
    const b0 = base(); const s0: AppState = { ...b0, settings: { ...b0.settings, mode: 'unit' }, rules: { ...b0.rules, twoPerDay: 'free', twoGap: 0 }, guards: { [WED]: { th1: 3, mg1: 3 }, [SUN]: { th7: 4 } } };
    st.commit(s0);
    st.commit(run(st.state, { t: 'setDutyOnce', date: WED, who: '3', once: true }));
    const before = JSON.stringify({ g: st.state.guards, o: st.state.dutyOnce });
    const p = st.commit(run(st.state, { t: 'swapDuties', a: A('th1'), b: { pid: 4, date: SUN, k: 'th7' }, force: 'δοκιμή' }));
    expect(st.state.guards[WED]).toEqual({ th1: 4, mg1: 3 }); expect(st.state.dutyOnce?.[WED]).toBeUndefined();
    st.revert(p);
    expect(JSON.stringify({ g: st.state.guards, o: st.state.dutyOnce })).toBe(before);
    st.close();
  });
});

// rewrite: the texts of the dialog (widgets/swap-duties/model/view.ts), main's words unchanged
describe('Ανταλλαγή υπηρεσιών: παράθυρο (rewrite)', () => {
  it('γραμμές ελέγχου, κελί και γιατί είναι γκρι το κουμπί', () => {
    const s = base(); const who = (id: number) => 'P' + id;
    const pl = swapPlan(s, A('th1'), { pid: 4, date: SUN, k: 'th7' }, T);
    expect(planLines(pl, who).map(l => (l.ok ? '✓ ' : '⚠ ') + l.text)).toEqual([
      '✓ Κανείς δεν έχει άδεια, ιατρικό, έξοδο ή κανόνα που να εμποδίζει',
      '⚠ ΣΚ/αργία: P3 +1 αργία (0 → 1)', '⚠ ΣΚ/αργία: P4 −1 αργία (1 → 0)',
      '✓ Τα σύνολα του μήνα μένουν ίδια',
    ]);
    expect(planLines(swapPlan(s, A('th1'), { pid: 8, date: WED }, T), who).slice(-2).map(l => l.text)).toEqual(['Υπηρεσίες δεκέμβριος: P3 1 → 0', 'Υπηρεσίες δεκέμβριος: P8 0 → 1']);
    expect(cellOf(s, 3, WED)).toEqual({ pid: 3, date: WED, k: 'th1' }); expect(cellOf(s, 8, WED)).toEqual({ pid: 8, date: WED });
    expect(seatTxt(null)).toBe('τίποτα (κενό κελί)'); expect(seatTxt(pl.moves[0].from)).toMatch(/^Τετ 02\/12 · /);
    expect(blockWhy(null, '', false)).toBe('Διάλεξε με ποιον'); expect(blockWhy(pl, '', false)).toBeUndefined();
    expect(blockWhy({ ...pl, soft: ['x'] }, ' ', false)).toBe('Γράψε τον λόγο');
    expect(blockWhy({ ...pl, past: [WED] }, '', false)).toBe('Ξεκλείδωσε τη μέρα που πέρασε'); expect(blockWhy({ ...pl, past: [WED] }, '', true)).toBeUndefined();
  });
});
