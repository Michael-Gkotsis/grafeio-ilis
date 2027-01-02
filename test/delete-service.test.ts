// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Διαγραφή υπηρεσιών και εντύπων (Michael, 1/12): η υπηρεσία, ο Λ/Υ και ο Δ/Υ (ο καθένας μόνος του) φεύγουν από λίστες, θέσεις,
// αυτόματη συμπλήρωση, ΦΡΟΥΡΑ και επιλογές, αλλά μένουν κρυμμένες στα δεδομένα: οι περασμένες υπηρεσίες κρατούν τον κωδικό τους.
// Ανενεργός Λ/Υ-Δ/Υ: η γραμμή «Λ/Υ:» της ΗΚΑΙ (πίσω όψη) μένει κενή και ο μόνιμος δεν γράφεται. Κρύψε ΣΒΕΝ/ΣΠΕΝ. Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, phaseDelWhy, type Command, type Ctx } from '../src/shared/commands';
import { fillFroura } from '../src/main/exports';
import { dutyCheck } from '../src/main/excel';
import { readBook } from '../src/main/sources';
import { Workbook } from '../src/main/xlsx';
import { Store } from '../src/main/db';
import { codeErrors } from '../src/shared/codes';
import { blocksOf, everyBlock, phaseList, type AppState } from '../src/shared/domain';
import { hkOrgans } from '../src/shared/hkaiText';
import { dutyStats, postBy, postsOf } from '../src/shared/rules';
import { fakeState } from './fixtures';

const D = '2026-10-12';
let seq = 0; const ctx: Ctx = { today: D, newId: () => 'a' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');

function withGate(): { s: AppState; gate: string; k: string; code: string } {
  const s = run(fakeState(30), { t: 'addBlock', phase: 'sven', name: 'Πύλη', kind: 'other', armed: false, n: 1, hrs: '24ωρη' });
  const b = s.settings.blocks.find(x => x.name === 'Πύλη')!;
  return { s: { ...s, guards: { '2026-10-05': { [b.posts[0].k]: 1 }, '2026-10-11': { [b.posts[0].k]: 2 }, '2026-10-14': { [b.posts[0].k]: 3, th1: 4 } } }, gate: b.id, k: b.posts[0].k, code: b.posts[0].code! };
}
const cellsOf = async (x: AppState) => { const ws = await (await Workbook.open((await fillFroura(T('froura.xlsx'), x, D)).data)).sheet(0); return JSON.stringify(Array.from({ length: 90 }, (_, r) => 'ABCDEFGHIJKLMNOP'.split('').map(c => ws.get(c + (r + 1)))).flat()); };

describe('διαγραφή υπηρεσίας', () => {
  it('οι περασμένες μένουν με τον κωδικό τους, οι μελλοντικές φεύγουν, φεύγει από θέσεις, συμπλήρωση και ΦΡΟΥΡΑ', async () => {
    const { s: s0, gate, k, code } = withGate();
    const r = apply(s0, { t: 'delBlock', phase: 'sven', id: gate }, ctx);
    const s = r.state;
    expect(r.text).toContain('βγήκε 1 υπηρεσία από αύριο και μετά');
    expect(s.guards).toEqual({ '2026-10-05': { [k]: 1 }, '2026-10-11': { [k]: 2 }, '2026-10-14': { th1: 4 } });
    const b = s.settings.blocks.find(x => x.id === gate)!;
    expect(b.gone).toBe(D); expect(b.hidden).toBe(true); expect(b.keep).toBeUndefined();
    expect(postsOf(s.settings).some(x => x.k === k)).toBe(false);
    expect(postBy(s, k)?.code).toBe(code);   // ο κωδικός μένει για τις περασμένες
    expect(dutyStats(s).get(1)!.total).toBe(1);   // μετρούν στον έλεγχο και στη δικαιοσύνη
    expect(run(s, { t: 'autofill', date: '2026-10-20' }).guards['2026-10-20']?.[k]).toBeUndefined();
    expect(await cellsOf(run(s0, { t: 'autofill', date: D }))).toContain('ΠΥΛΗ');
    expect(await cellsOf(run(s, { t: 'autofill', date: D }))).not.toContain('ΠΥΛΗ');
    // Έλεγχος υπηρεσιών (Excel): η στήλη και οι περασμένες μένουν
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-del-')), 'x.xlsx');
    fs.writeFileSync(f, (await dutyCheck({ ...s, guards: { ...s.guards, '2026-10-14': undefined as never } }, '2026-10')).data);
    const rows = (await readBook(f)).sheets[0].rows; const c = rows[2].indexOf('ΠΥΛΗ'); expect(c).toBeGreaterThan(0);
    expect(rows.find(x => x[2] === s.people[0].last)![c]).toBe(1);
    // δεν αλλάζει πια
    expect(() => run(s, { t: 'setBlock', phase: 'sven', id: gate, patch: { hidden: false } })).toThrow(/διαγραφεί/);
    expect(() => run(s, { t: 'editBlock', phase: 'sven', id: gate, name: 'Χ', hrs: {} })).toThrow(/διαγραφεί/);
    expect(() => run(s, { t: 'delBlock', phase: 'sven', id: gate })).toThrow();
  });

  it('επαναφορά: ξαναμπαίνει όπως πριν· ο κωδικός και τα κλειδιά δεν ξαναδίνονται σε νέα υπηρεσία', () => {
    const { s: s0, gate, k, code } = withGate();
    const del = run(s0, { t: 'delBlock', phase: 'sven', id: gate });
    // νέα υπηρεσία με το ίδιο όνομα: άλλο id, άλλο κλειδί θέσης, άλλος κωδικός
    const nw = run(del, { t: 'addBlock', phase: 'sven', name: 'Πύλη', kind: 'other', armed: false, n: 1, hrs: '24ωρη' });
    const nb = nw.settings.blocks.filter(x => x.name === 'Πύλη' && !x.gone)[0];
    expect(nb.id).not.toBe(gate); expect(nb.posts[0].k).not.toBe(k); expect(nb.posts[0].code).not.toBe(code);
    expect(codeErrors(nw.settings)).toEqual([]);
    // επαναφορά της πρώτης
    const back = run(nw, { t: 'restoreBlock', phase: 'sven', id: gate });
    const b = back.settings.blocks.find(x => x.id === gate)!;
    expect(b.gone).toBeUndefined(); expect(b.hidden).toBeUndefined();
    expect(postsOf(back.settings).some(x => x.k === k)).toBe(true);
    expect(() => run(back, { t: 'restoreBlock', phase: 'sven', id: gate })).toThrow();
    // κάθε κλειδί θέσης μία φορά σε όλα τα έντυπα (εκτός από τα ίδια κλειδιά των αντιγράφων εντύπου)
    expect(new Set(everyBlock(back.settings).filter(x => x.custom).flatMap(x => x.posts.map(p => p.k))).size).toBe(2);
  });

  it('ΣΒΕΝ: διαγράφεται και υπηρεσία του εντύπου (μαγειρεία)· μια αναίρεση για κάθε ενέργεια', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gidel-'));
    const st = new Store(dir, WASM); await st.open();
    const { s: s0, gate } = withGate();
    st.commit({ ...s0, people: s0.people });
    const snap = () => JSON.stringify([st.state.settings, st.state.guards]);
    for (const c of [
      { t: 'delBlock', phase: 'sven', id: gate }, { t: 'delBlock', phase: 'sven', id: 'ly', k: 'dy' }, { t: 'setLyPost', phase: 'sven', k: 'ly', hidden: true },
      { t: 'hidePhase', id: 'spen', hide: true }, { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'sven' }
    ] as Command[]) {
      const before = snap();
      const patch = st.commit(apply(st.state, c, ctx).state);
      expect(snap()).not.toBe(before);
      st.revert(patch);
      expect(snap()).toBe(before);
      st.commit(apply(st.state, c, ctx).state);
    }
    const own = st.state.settings.phases![0].id;
    // διαγραφή και επαναφορά εντύπου με ιστορικό: μια αναίρεση
    st.commit({ ...st.state, guards: { ...st.state.guards, '2026-10-01': { ...(st.state.guards['2026-10-01'] || {}), th1: 1 } } });
    const before = snap();
    const patch = st.commit(apply(st.state, { t: 'delPhase', id: own }, ctx).state);
    expect(snap()).not.toBe(before); st.revert(patch); expect(snap()).toBe(before);
    st.close();
  });
});

describe('Λ/Υ και Δ/Υ μόνοι τους', () => {
  it('ανενεργός Λ/Υ: ΗΚΑΙ πίσω όψη χωρίς Λ/Υ, χωρίς μόνιμο άτομο· ο Δ/Υ μένει', () => {
    let s = run(fakeState(30), { t: 'setSettings', settings: { fixed: { ly: 1, dy: 2 } }, text: 'μόνιμοι' });
    s = { ...s, guards: { [D]: { ly: 3, dy: 4 } } };
    expect(hkOrgans(s, D)).toEqual({ ly: 3, dy: 4 });
    const g = { ...s, guards: {} };
    expect(hkOrgans(g, D)).toEqual({ ly: 1, dy: 2 });   // χωρίς αλλαγή: ο μόνιμος γράφεται όπως πάντα
    const off = run(s, { t: 'setLyPost', phase: 'sven', k: 'ly', hidden: true });
    expect(hkOrgans(off, D)).toEqual({ ly: 3, dy: 4 });   // όποιος ήταν ήδη γραμμένος (ως σήμερα) μένει στην ΗΚΑΙ εκείνης της μέρας
    expect(hkOrgans({ ...off, guards: {} }, D)).toEqual({ dy: 2 });
    expect(postsOf(off.settings).map(x => x.k)).not.toContain('ly'); expect(postsOf(off.settings).map(x => x.k)).toContain('dy');
    // ξανά ενεργός
    expect(hkOrgans(run(off, { t: 'setLyPost', phase: 'sven', k: 'ly', hidden: false }), D)).toEqual({ ly: 3, dy: 4 });
    // ο μόνιμος που έμεινε στη ρύθμιση δεν κρατά τον στρατιώτη από τις άλλες υπηρεσίες
    expect(run(off, { t: 'autofill', date: '2026-10-20' }).guards['2026-10-20']?.ly).toBeUndefined();
  });

  it('διαγραφή Λ/Υ: από αύριο φεύγει η υπηρεσία, οι περασμένες μένουν με κωδικό, επαναφορά, ο Δ/Υ δεν επηρεάζεται', () => {
    let s = fakeState(30); s = { ...s, guards: { '2026-10-05': { ly: 1, dy: 2 }, '2026-10-14': { ly: 3, dy: 4 } } };
    const del = run(s, { t: 'delBlock', phase: 'sven', id: 'ly', k: 'ly' });
    expect(del.guards).toEqual({ '2026-10-05': { ly: 1, dy: 2 }, '2026-10-14': { dy: 4 } });
    const p = blocksOf(del.settings, 'sven').filter(b => b.kind === 'ly').flatMap(b => b.posts);
    expect(p.find(x => x.k === 'ly')).toMatchObject({ gone: D, hidden: true, code: 'ΛΥ' }); expect(p.find(x => x.k === 'dy')!.hidden).toBeUndefined();
    expect(postBy(del, 'ly')?.code).toBe('ΛΥ');
    expect(() => run(del, { t: 'setLyPost', phase: 'sven', k: 'ly', hidden: false })).toThrow();
    const back = run(del, { t: 'restoreBlock', phase: 'sven', id: 'ly', k: 'ly' });
    expect(postsOf(back.settings).map(x => x.k)).toContain('ly');
    // ολόκληρο το μπλοκ Λ/Υ-Δ/Υ δεν διαγράφεται με μιας
    expect(() => run(s, { t: 'delBlock', phase: 'sven', id: 'ly' })).toThrow();
    expect(() => run(s, { t: 'setBlock', phase: 'sven', id: 'ly', patch: { hidden: true } })).toThrow();
  });

  it('ΦΡΟΥΡΑ: ανενεργός ή διαγραμμένος Λ/Υ: η γραμμή «Λ/Υ:» φεύγει, του Δ/Υ μένει', async () => {
    const s = fakeState(60);
    const txt = async (x: AppState) => { const ws = await (await Workbook.open((await fillFroura(T('froura.xlsx'), x, D)).data)).sheet(0); return Array.from({ length: 40 }, (_, r) => 'ABCDEFGHIJKLMNOP'.split('').map(c => ws.get(c + (r + 1))).filter(Boolean)).flat().map(String); };
    const a = await txt(s);
    expect(a.some(v => /^Λ\/Υ:/.test(v))).toBe(true); expect(a.some(v => /^Δ\/Υ:/.test(v))).toBe(true);
    for (const x of [run(s, { t: 'setLyPost', phase: 'sven', k: 'ly', hidden: true }), run(s, { t: 'delBlock', phase: 'sven', id: 'ly', k: 'ly' })]) {
      const b = await txt(x);
      expect(b.some(v => /^Λ\/Υ:/.test(v))).toBe(false); expect(b.some(v => /^Δ\/Υ:/.test(v))).toBe(true);
    }
  });
});

describe('έντυπα υπηρεσιών', () => {
  it('δικό σου έντυπο με ιστορικό: διαγράφεται και κρύβεται· χωρίς ιστορικό σβήνεται· όχι το έντυπο που ισχύει', () => {
    let s = run(fakeState(30), { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'sven' });
    const id = s.settings.phases![0].id;
    s = run(s, { t: 'addBlock', phase: id, name: 'Περίπολος', kind: 'other', armed: false, n: 1, hrs: '' });
    const k = blocksOf(s.settings, id).find(b => b.name === 'Περίπολος')!.posts[0].k;
    s = { ...s, guards: { '2026-10-05': { [k]: 1 }, '2026-10-14': { [k]: 2 } } };
    const cur = run(s, { t: 'setPhase', phase: id });
    expect(phaseDelWhy(cur, id)).toMatch(/Ισχύει τώρα/);
    expect(() => run(cur, { t: 'delPhase', id })).toThrow(/Ισχύει τώρα/);
    expect(phaseDelWhy(s, id)).toBe('');
    const del = run(s, { t: 'delPhase', id });
    expect(del.settings.phases).toHaveLength(1); expect(del.settings.phases![0].gone).toBe(D);
    expect(phaseList(del.settings).map(x => x.id)).toEqual(['sven', 'spen']);
    expect(del.guards).toEqual({ '2026-10-05': { [k]: 1 } });   // οι περασμένες μένουν, οι μελλοντικές φεύγουν
    expect(postBy(del, k)?.code).toBeTruthy();   // ο κωδικός μένει στις περασμένες
    expect(dutyStats(del).get(1)!.total).toBe(1);
    expect(() => run(del, { t: 'setPhase', phase: id })).toThrow();
    expect(() => run(del, { t: 'delPhase', id })).toThrow();
    // νέο έντυπο με το ίδιο όνομα: νέο id, νέα κλειδιά, χωρίς κωδικούς που συγκρούονται
    const again = run(run(del, { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'sven' }), { t: 'addBlock', phase: 'sven', name: 'Νέα', kind: 'other', armed: false, n: 1, hrs: '' });
    expect(codeErrors(again.settings)).toEqual([]);
    // χωρίς ιστορικό: σβήνεται όπως πριν
    const clean = run(run(fakeState(30), { t: 'addPhase', name: 'ΔΟΚΙΜΗ', from: 'sven' }), { t: 'addPhase', name: 'ΑΛΛΟ', from: 'spen' });
    expect(run(clean, { t: 'delPhase', id: clean.settings.phases![0].id }).settings.phases!.map(x => x.name)).toEqual(['ΑΛΛΟ']);
  });

  it('ΣΒΕΝ/ΣΠΕΝ: «Κρύψε» τα βγάζει από τις λίστες, μένουν βάση για νέα έντυπα· όχι το έντυπο που ισχύει', () => {
    const s = fakeState(30);
    expect(() => run(s, { t: 'delPhase', id: 'sven' })).toThrow();
    expect(() => run(s, { t: 'hidePhase', id: 'sven', hide: true })).toThrow(/Ισχύει τώρα/);
    const h = run(s, { t: 'hidePhase', id: 'spen', hide: true });
    expect(h.settings.phasesOff).toEqual(['spen']); expect(phaseList(h.settings).map(x => x.id)).toEqual(['sven']);
    expect(() => run(h, { t: 'setPhase', phase: 'spen' })).toThrow();
    expect(() => run(h, { t: 'hidePhase', id: 'sven', hide: true })).toThrow();
    // βάση νέου εντύπου: ΣΠΕΝ, ακόμη και κρυμμένη
    const own = run(h, { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'spen' });
    expect(own.settings.phases![0].base).toBe('spen'); expect(blocksOf(own.settings, own.settings.phases![0].id).some(b => b.id === 'sk')).toBe(true);
    const back = run(h, { t: 'hidePhase', id: 'spen', hide: false });
    expect(back.settings.phasesOff).toBeUndefined(); expect(phaseList(back.settings)).toHaveLength(2);
  });
});
