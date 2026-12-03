// Υπηρεσία με «Πότε ισχύει» (BlockDef.from/to) και «Νέα έκδοση από…» (BlockDef.of), Michael 1/12.
// Έξω από τις μέρες η υπηρεσία δεν υπάρχει: Θέσεις, αυτόματη συμπλήρωση, συμπλήρωση μήνα, ΦΡΟΥΡΑ. Οι περασμένες υπηρεσίες μένουν στον έλεγχο και στη δικαιοσύνη.
// Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { fillFroura } from '../src/main/exports';
import { dutyCheck } from '../src/main/excel';
import { readBook } from '../src/main/sources';
import { Workbook } from '../src/main/xlsx';
import { Store } from '../src/main/db';
import { codeErrors } from '../src/shared/codes';
import { checkOwnCols, checkOwnOf } from '../src/core/duty/checkCols';
import { everyBlock, type AppState } from '../src/shared/domain';
import { dutyStats, fairKey, fillDay, postBy, postsOf, postsOn, capCols } from '../src/shared/rules';
import { fillStep } from '../src/core/cadre/monthFill';
import { fakeState } from './fixtures';

const D = '2026-10-12';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'a' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');

function gate(n = 60): { s: AppState; id: string; ks: string[] } {
  const s = run(fakeState(n), {
    t: 'addBlock',
    phase: 'sven',
    name: 'Πύλη',
    kind: 'other',
    armed: false,
    n: 2,
    hrs: '24ωρη',
  });
  const b = s.settings.blocks.find((x) => x.name === 'Πύλη')!;
  return { s, id: b.id, ks: b.posts.map((p) => p.k) };
}
const edit = (s: AppState, id: string, patch: Partial<Extract<Command, { t: 'editBlock' }>>) =>
  apply(s, { t: 'editBlock', phase: 'sven', id, name: 'Πύλη', hrs: {}, ...patch }, ctx);
const cellsOf = async (x: AppState, d: string) => {
  const ws = await (await Workbook.open((await fillFroura(T('froura.xlsx'), x, d)).data)).sheet(0);
  return JSON.stringify(
    Array.from({ length: 90 }, (_, r) => 'ABCDEFGHIJKL'.split('').map((c) => String(ws.get(c + (r + 1)) ?? ''))),
  );
};

describe('Πότε ισχύει: από–έως', () => {
  it('μόνο μέσα στις μέρες: Θέσεις, αυτόματη συμπλήρωση, ΦΡΟΥΡΑ· τα postsOf μένουν ίδια', async () => {
    const { s: s0, id, ks } = gate();
    const s = edit(s0, id, { from: '2026-10-20', to: '2026-10-25' }).state;
    const b = s.settings.blocks.find((x) => x.id === id)!;
    expect([b.from, b.to]).toEqual(['2026-10-20', '2026-10-25']);
    expect(postsOn(s.settings, '2026-10-19').some((p) => ks.includes(p.k))).toBe(false);
    expect(postsOn(s.settings, '2026-10-20').some((p) => ks.includes(p.k))).toBe(true);
    expect(postsOn(s.settings, '2026-10-25').some((p) => ks.includes(p.k))).toBe(true);
    expect(postsOn(s.settings, '2026-10-26').some((p) => ks.includes(p.k))).toBe(false);
    expect(postsOf(s.settings).some((p) => ks.includes(p.k))).toBe(true); // χωρίς μέρα όλα όπως πριν
    expect(postsOn(s.settings, '2026-10-19')).toBe(postsOn(s.settings, '2026-10-19')); // ίδιος πίνακας (cache)
    // αυτόματη
    expect(ks.some((k) => run(s, { t: 'autofill', date: '2026-10-19' }).guards['2026-10-19']?.[k])).toBe(false);
    expect(ks.every((k) => run(s, { t: 'autofill', date: '2026-10-22' }).guards['2026-10-22']?.[k])).toBe(true);
    // ΦΡΟΥΡΑ
    expect(await cellsOf(run(s, { t: 'autofill', date: '2026-10-22' }), '2026-10-22')).toContain('ΠΥΛΗ');
    expect(await cellsOf(run(s, { t: 'autofill', date: '2026-10-19' }), '2026-10-19')).not.toContain('ΠΥΛΗ');
    // το μόνο με «Από» ή μόνο με «Έως»
    const t = edit(s0, id, { to: '2026-10-25' }).state;
    expect(postsOn(t.settings, '2026-01-01').length).toBe(postsOf(t.settings).length);
    expect(postsOn(t.settings, '2026-11-01').length).toBe(postsOf(t.settings).length - 2);
    expect(() => edit(s0, id, { from: '2026-10-25', to: '2026-10-20' })).toThrow(/μετά/);
    // «Πάντα» ξανά
    const u = edit(s, id, { from: null, to: null }).state;
    const bu = u.settings.blocks.find((x) => x.id === id)!;
    expect(bu.from).toBeUndefined();
    expect(bu.to).toBeUndefined();
  });

  it('συμπλήρωση μήνα στο όριο: μόνο οι μέρες μέσα παίρνουν την υπηρεσία', () => {
    const { s: s0, id, ks } = gate();
    const s = edit(s0, id, { from: '2026-10-20', to: '2026-10-22' }).state;
    let st = s;
    const got: Record<string, boolean> = {};
    for (const d of ['2026-10-19', '2026-10-20', '2026-10-22', '2026-10-23']) {
      const r = fillStep(st, d);
      st = r.state;
      got[d] = ks.every((k) => st.guards[d]?.[k]);
      expect(ks.some((k) => st.guards[d]?.[k]) && !got[d]).toBe(false);
    }
    expect(got).toEqual({ '2026-10-19': false, '2026-10-20': true, '2026-10-22': true, '2026-10-23': false });
    // η εντολή δεν δέχεται θέση εκτός μέρας
    const r = apply(s, { t: 'fillMonth', days: [{ date: '2026-10-23', seats: { [ks[0]]: 1, th1: 2 } }] }, ctx).state;
    expect(r.guards['2026-10-23'][ks[0]]).toBeUndefined();
    expect(r.guards['2026-10-23'].th1).toBe(2);
    expect(fillDay(s, '2026-10-23').guards['2026-10-23']?.[ks[0]]).toBeUndefined();
  });

  it('αλλαγή ημερομηνιών: βγαίνουν οι υπηρεσίες εκτός, μόνο από αύριο· οι περασμένες και η σημερινή μένουν· μία αναίρεση', () => {
    const { s: s0, id, ks } = gate();
    const k = ks[0];
    const s1 = {
      ...s0,
      guards: {
        '2026-10-05': { [k]: 1 },
        [D]: { [k]: 2 },
        '2026-10-13': { [k]: 3, th1: 4 },
        '2026-10-20': { [k]: 5 },
        '2026-10-30': { [k]: 6 },
      },
    };
    const r = edit(s1, id, { from: '2026-10-14', to: '2026-10-25' });
    // 13/10 (αύριο) είναι εκτός από, 30/10 εκτός έως· 20/10 μένει· οι περασμένες (5/10, σήμερα) μένουν
    expect(r.state.guards).toEqual({
      '2026-10-05': { [k]: 1 },
      [D]: { [k]: 2 },
      '2026-10-13': { th1: 4 },
      '2026-10-20': { [k]: 5 },
    });
    expect(r.text).toContain('βγήκαν 2 υπηρεσίες από αύριο και μετά');
    expect(dutyStats(r.state).get(1)!.total).toBe(1); // η περασμένη μετρά ακόμα
  });

  it('μία αναίρεση γυρίζει τις ημερομηνίες και τις υπηρεσίες που βγήκαν', async () => {
    const { s: s0, id, ks } = gate();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-dt-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit({ ...s0, guards: { '2026-10-30': { [ks[0]]: 6 } } });
    const before = JSON.stringify(st.state);
    const patch = st.commit(edit(st.state, id, { from: '2026-10-14', to: '2026-10-25' }).state);
    expect(st.state.guards['2026-10-30']).toBeUndefined();
    st.revert(patch);
    expect(JSON.stringify(st.state)).toBe(before);
    st.close();
  });
});

describe('Νέα έκδοση από…', () => {
  it('προεπισκόπηση ΦΡΟΥΡΑ στις Θέσεις: η νέα έκδοση δεν βγάζει επιπλέον γραμμές, ίδιες με πριν την έκδοση', async () => {
    const { frouraSheet } = await import('../src/renderer/sheets');
    const { s: s0, id, ks } = gate();
    const s1 = { ...s0, guards: { '2026-10-20': { [ks[0]]: 5, [ks[1]]: 6 } } };
    const s = apply(s1, { t: 'blockVersion', phase: 'sven', id, from: '2026-10-18' }, ctx).state;
    expect(frouraSheet(s, '2026-10-20').rows.length).toBe(frouraSheet(s1, '2026-10-20').rows.length);
    expect(JSON.stringify(frouraSheet(s, '2026-10-20').rows)).toBe(JSON.stringify(frouraSheet(s1, '2026-10-20').rows));
  });
  it('η παλιά τελειώνει την προηγούμενη μέρα, το αντίγραφο ξεκινά, οι υπηρεσίες από τη μέρα περνούν στα νέα κλειδιά', () => {
    const { s: s0, id, ks } = gate();
    const s1 = { ...s0, guards: { '2026-10-13': { [ks[0]]: 3 }, '2026-10-20': { [ks[0]]: 5, [ks[1]]: 6 } } };
    const r = apply(s1, { t: 'blockVersion', phase: 'sven', id, from: '2026-10-18' }, ctx);
    const s = r.state;
    const o = s.settings.blocks.find((x) => x.id === id)!;
    const c = s.settings.blocks.find((x) => x.of === id)!;
    expect(o.to).toBe('2026-10-17');
    expect(c.from).toBe('2026-10-18');
    expect(c.of).toBe(id);
    expect(c.name).toBe('Πύλη');
    expect(c.posts.map((p) => p.code)).toEqual(o.posts.map((p) => p.code)); // ίδιοι κωδικοί θέσεων
    expect(c.posts.every((p) => !ks.includes(p.k))).toBe(true);
    expect(s.guards['2026-10-13']).toEqual({ [ks[0]]: 3 });
    expect(s.guards['2026-10-20']).toEqual({ [c.posts[0].k]: 5, [c.posts[1].k]: 6 });
    // μία μέρα μόνο ισχύει η καθεμία
    const keys = (d: string) =>
      postsOn(s.settings, d)
        .filter((p) => p.block === id || p.block === c.id)
        .map((p) => p.block);
    expect(new Set(keys('2026-10-17'))).toEqual(new Set([id]));
    expect(new Set(keys('2026-10-18'))).toEqual(new Set([c.id]));
    // ίδιος κωδικός σε δύο εκδόσεις: όχι λάθος· postBy βρίσκει το σωστό μπλοκ για παλιές και νέες μέρες
    expect(codeErrors(s.settings)).toEqual([]);
    expect(postBy(s, ks[0])!.block).toBe(id);
    expect(postBy(s, c.posts[0].k)!.block).toBe(c.id);
    // δεν γίνεται σε περασμένη μέρα, ούτε εκτός μερών
    expect(() => apply(s0, { t: 'blockVersion', phase: 'sven', id, from: D }, ctx)).toThrow(/αύριο/);
    expect(() => apply(s, { t: 'blockVersion', phase: 'sven', id, from: '2026-10-30' }, ctx)).toThrow(/μέσα/);
    expect(() => apply(s0, { t: 'blockVersion', phase: 'sven', id: 'ly', from: '2026-10-18' }, ctx)).toThrow();
    // οι μέρες των εκδόσεων δεν πέφτουν η μία πάνω στην άλλη
    expect(() => edit(s, c.id, { from: '2026-10-10' })).toThrow(/πάνω στην άλλη/);
    expect(edit(s, c.id, { from: '2026-10-19' }).state.settings.blocks.find((x) => x.id === c.id)!.from).toBe(
      '2026-10-19',
    );
  });

  it('δικαιοσύνη: μετρούν μαζί ως μία υπηρεσία· ίδιο κλειδί και ίδια στήλη στον Έλεγχο και στα «δεν κάνει»', async () => {
    const { s: s0, id, ks } = gate();
    const s1 = {
      ...s0,
      guards: { '2026-10-13': { [ks[0]]: 3 }, '2026-10-14': { [ks[1]]: 3 }, '2026-10-20': { [ks[0]]: 3 } },
    };
    const s = run(s1, { t: 'blockVersion', phase: 'sven', id, from: '2026-10-18' });
    const c = s.settings.blocks.find((x) => x.of === id)!;
    const st = dutyStats(s).get(3)!;
    expect(st.total).toBe(3);
    expect(st.byKind['b:' + id]).toBe(3);
    expect(st.byKind['b:' + c.id]).toBeUndefined();
    expect(fairKey(s, postBy(s, c.posts[0].k)!)).toBe('b:' + id);
    expect(fairKey(s, postBy(s, ks[0])!)).toBe('b:' + id);
    expect(capCols(s.settings).filter((x) => x.label === 'Πύλη')).toHaveLength(1);
    expect(checkOwnCols(s.settings, 'all').map((x) => x.name)).toEqual(['ΠΥΛΗ']);
    expect(checkOwnOf(s.settings).get(c.id)).toBe(checkOwnOf(s.settings).get(id));
    // Έλεγχος υπηρεσιών (Excel): μία στήλη, και οι δύο εκδόσεις μετρούν σε αυτήν
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-ver-')), 'x.xlsx');
    fs.writeFileSync(
      f,
      (await dutyCheck({ ...s, guards: { ...s.guards, '2026-10-20': { [c.posts[0].k]: 3 } } }, '2026-10')).data,
    );
    const rows = (await readBook(f)).sheets[0].rows;
    const heads = rows[2];
    expect(heads.filter((x) => x === 'ΠΥΛΗ')).toHaveLength(1);
    expect(rows.find((x) => x[2] === s.people[2].last)![heads.indexOf('ΠΥΛΗ')]).toBe(3);
    expect(everyBlock(s.settings).filter((b) => b.name === 'Πύλη')).toHaveLength(2);
  });

  it('ΦΡΟΥΡΑ και αυτόματη: η έκδοση που ισχύει τη μέρα· μία αναίρεση', async () => {
    const { s: s0, id, ks } = gate();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-ver2-'));
    const st = new Store(dir, WASM);
    await st.open();
    st.commit(s0);
    const before = JSON.stringify(st.state);
    const patch = st.commit(apply(st.state, { t: 'blockVersion', phase: 'sven', id, from: '2026-10-18' }, ctx).state);
    const s = st.state;
    const c = s.settings.blocks.find((x) => x.of === id)!;
    const a = run(s, { t: 'autofill', date: '2026-10-16' }),
      b = run(s, { t: 'autofill', date: '2026-10-20' });
    expect(ks.every((k) => a.guards['2026-10-16']?.[k])).toBe(true);
    expect(c.posts.some((p) => a.guards['2026-10-16']?.[p.k])).toBe(false);
    expect(c.posts.every((p) => b.guards['2026-10-20']?.[p.k])).toBe(true);
    expect(ks.some((k) => b.guards['2026-10-20']?.[k])).toBe(false);
    // και οι δύο μέρες βγάζουν την υπηρεσία στο ίδιο μέρος του εντύπου
    const pa = await cellsOf(a, '2026-10-16'),
      pb = await cellsOf(b, '2026-10-20');
    expect(pa).toContain('ΠΥΛΗ');
    expect(pb).toContain('ΠΥΛΗ');
    // με τα ονόματα που μπήκαν
    const who = (x: AppState, d: string, ps: string[]) =>
      ps.map((k) => x.people.find((p) => p.id === x.guards[d][k])!.last);
    for (const n of who(a, '2026-10-16', ks)) expect(pa).toContain(n.toUpperCase());
    for (const n of who(
      b,
      '2026-10-20',
      c.posts.map((p) => p.k),
    ))
      expect(pb).toContain(n.toUpperCase());
    st.revert(patch);
    expect(JSON.stringify(st.state)).toBe(before);
    st.close();
  });

  it('υπηρεσία εκτός ημερομηνιών δεν μπαίνει στο έντυπο της μέρας, όπως η «Ανενεργή»', async () => {
    const { s: s0, id } = gate();
    const s = run(s0, { t: 'blockVersion', phase: 'sven', id, from: '2026-10-18' });
    const o = edit(s, id, { to: '2026-10-14' }).state; // κενό 15-17/10: η υπηρεσία δεν υπάρχει
    expect(await cellsOf(run(o, { t: 'autofill', date: '2026-10-16' }), '2026-10-16')).not.toContain('ΠΥΛΗ');
  });
});
