// biome-ignore-all format: dense test code, one line per check
// PC.6d2: the draft of the wizard «Νέα ΗΚΑΙ»: the two starts, the ticks, the order, the rows and groups, the problems.
import { describe, expect, it } from 'vitest';
import { hkTableGrid } from '../src/core/hkai/hkTable';
import { HK_T_COLS_MAX, HK_T_GROUPS_MAX, HK_T_TEXT_MAX, readHkTable } from '../src/core/hkai/hkTableDef';
import { absKeysOf, kolKeysOf } from '../src/core/people/hkRows';
import type { Report } from '../src/core/model/reportTypes';
import { mergeHkForm, replaceHkForm } from '../src/renderer/pages/hkai/model/newHkSave';
import { addGroup, draftOfForm, editTarget, editTitle, dropCol, dropGroup, editGroup, finalDef, firstProblem, fromApp, fromZero, groupsOf, hasState, hasVal, moveCol, newDraft, rankChoices, rowCounts, setBy, setHideEmpty, setTotal, stateChoices, stepProblem, toggleState, toggleVal } from '../src/renderer/pages/hkai/model/newHk';
import { fakeState } from './fixtures';

const D = '2026-12-15';
const s = fakeState(12);

describe('«Νέα ΗΚΑΙ»: οι δύο αρχές', () => {
  it('η fromApp έχει όλες τις στήλες της εφαρμογής (χωρίς την κενή), όλα τα σύνολα και γραμμές ανά βαθμό', () => {
    const d = fromApp(s);
    const keys = [...kolKeysOf(s.settings.lists), ...absKeysOf(s.settings.lists)].filter((k) => k !== 'bl');
    expect(d.cols).toEqual(keys.map((col) => ({ k: 'state', col })));
    expect(hasState(d, 'bl')).toBe(false);
    expect(d.totals).toEqual({ total: true, kolSum: true, absSum: true, avail: true, rowSums: true, formulas: true });
    expect(d.rows).toEqual({ by: 'rank' });
    expect(readHkTable({ ...d, word: 'ΗΚΑΙ' })).not.toBeNull();
  });
  it('η fromZero δεν έχει στήλη, έχει το σύνολο δύναμης και γραμμές ανά βαθμό', () => {
    const d = fromZero();
    expect(d.cols).toEqual([]);
    expect(d.totals.total).toBe(true);
    expect(d.rows.by).toBe('rank');
  });
  it('η αλλαγή αρχής κρατά όνομα και χαρτί, αλλάζει τον ορισμό', () => {
    const a = newDraft(s, 'zero', 'ΗΚΑΛ');
    const b = newDraft(s, 'app', a.word, { name: 'ΗΚΑΛ ΑΣΚΗΣΗΣ', land: false });
    expect(b).toMatchObject({ start: 'app', name: 'ΗΚΑΛ ΑΣΚΗΣΗΣ', word: 'ΗΚΑΛ', land: false });
    expect(b.def.cols.length).toBeGreaterThan(5);
    expect(finalDef(b).word).toBe('ΗΚΑΛ');
  });
});

describe('«Νέα ΗΚΑΙ»: στήλες και τιμές', () => {
  it('τικ και ξε-τικ κατάστασης, νέα στήλη πάει τελευταία, όριο 24', () => {
    let d = fromZero();
    d = toggleState(toggleState(d, 'yp'), 'ka');
    expect(d.cols.map((c) => (c.k === 'state' ? c.col : ''))).toEqual(['yp', 'ka']);
    d = toggleState(d, 'yp');
    expect(hasState(d, 'yp')).toBe(false);
    let big = fromZero();
    for (let i = 0; i < 40; i++) big = toggleVal(big, { k: 'post', v: 'Π' + i }, 'Π');
    expect(big.cols).toHaveLength(HK_T_COLS_MAX);
  });
  it('τιμή της εφαρμογής: τικ, ξε-τικ, κεφαλίδα κομμένη στο όριο', () => {
    const v = { k: 'outs' as const };
    let d = toggleVal(fromZero(), v, 'Χ'.repeat(100));
    expect(hasVal(d, v)).toBe(true);
    expect((d.cols[0] as { head: string }).head).toHaveLength(HK_T_TEXT_MAX);
    d = toggleVal(d, v, 'x');
    expect(d.cols).toEqual([]);
  });
  it('σειρά: πάνω/κάτω ανταλλάσσει, στα άκρα δεν αλλάζει, ✕ βγάζει', () => {
    const d = toggleState(toggleState(toggleState(fromZero(), 'yp'), 'ka'), 'an');
    const col = (x: typeof d) => x.cols.map((c) => (c.k === 'state' ? c.col : ''));
    expect(col(moveCol(d, 2, -1))).toEqual(['yp', 'an', 'ka']);
    expect(col(moveCol(d, 0, 1))).toEqual(['ka', 'yp', 'an']);
    expect(moveCol(d, 0, -1)).toBe(d);
    expect(moveCol(d, 2, 1)).toBe(d);
    expect(col(dropCol(d, 1))).toEqual(['yp', 'an']);
  });
  it('οι επιλογές καταστάσεων δεν έχουν την κενή στήλη και έχουν όνομα', () => {
    const c = stateChoices(s);
    expect([...c.kol, ...c.abs].some(([k]) => k === 'bl')).toBe(false);
    expect(c.kol.find(([k]) => k === 'yp')?.[1]).toBeTruthy();
    expect(c.abs.length).toBeGreaterThan(5);
  });
});

describe('«Νέα ΗΚΑΙ»: γραμμές, ομάδες και σύνολα', () => {
  it('ομάδες: προσθήκη, όνομα, τικ γραμμών, αφαίρεση, όριο', () => {
    let d = setBy(fromZero(), 'group');
    d = addGroup(d);
    expect(groupsOf(d)).toEqual([{ name: 'Ομάδα 1', ranks: [] }]);
    const [r1, r2] = rankChoices(s);
    d = editGroup(editGroup(editGroup(d, 0, { name: 'Αξκοί' }), 0, { rank: r1 }), 0, { rank: r2 });
    expect(groupsOf(d)[0]).toEqual({ name: 'Αξκοί', ranks: [r1, r2] });
    expect(groupsOf(editGroup(d, 0, { rank: r1 }))[0].ranks).toEqual([r2]);
    expect(groupsOf(editGroup(d, 0, { name: 'Υ'.repeat(99) }))[0].name).toHaveLength(HK_T_TEXT_MAX);
    expect(groupsOf(dropGroup(d, 0))).toEqual([]);
    let many = d;
    for (let i = 0; i < 60; i++) many = addGroup(many);
    expect(groupsOf(many)).toHaveLength(HK_T_GROUPS_MAX);
  });
  it('η αλλαγή είδους γραμμής κρατά τις ομάδες· σύνολα και κρύψιμο των κενών', () => {
    const d = addGroup(setBy(fromZero(), 'group'));
    expect(groupsOf(setBy(d, 'rank'))).toHaveLength(1);
    expect(setBy(d, 'room').rows.by).toBe('room');
    expect(setHideEmpty(fromZero(), false).rows.hideEmpty).toBeUndefined();
    expect(setHideEmpty(fromZero(), true).rows.hideEmpty).toBe(true);
    expect(setTotal(fromZero(), 'avail', true).totals.avail).toBe(true);
  });
  it('οι αριθμοί της μέρας ανά γραμμή είναι του πίνακα· μια ομάδα χωρίς ομάδες δεν σπάει', () => {
    const rows = rowCounts(s, fromZero(), D);
    const grid = hkTableGrid(s, { ...fromZero(), rows: { by: 'rank' } }, D);
    const sold = grid.rows.find((r) => r.label === 'Στρατιώτες')!;
    expect(sold.cells[0]).toBeGreaterThan(0);
    expect(rows.find((r) => r.label === 'Στρατιώτες')?.n).toBe(sold.cells[0]);
    expect(rows.every((r) => !/ΣΥΝΟΛΟ/.test(r.label))).toBe(true);
    expect(grid.rows.length).toBeGreaterThan(rows.length - 1);
    expect(() => rowCounts(s, setBy(fromZero(), 'group'), D)).not.toThrow();
    expect(rowCounts(s, setBy(fromZero(), 'room'), D).length).toBeGreaterThan(0);
  });
});

describe('«Νέα ΗΚΑΙ»: προβλήματα', () => {
  const zero = newDraft(s, 'zero', 'ΗΚΑΙ');
  it('βήμα 1: λέξη και όνομα', () => {
    expect(stepProblem(zero, 0)).toBe('');
    expect(stepProblem({ ...zero, word: ' ' }, 0)).toContain('λέξη');
    expect(stepProblem({ ...zero, name: 'Χ'.repeat(61) }, 0)).toContain('60');
  });
  it('βήμα 2 θέλει μία στήλη', () => {
    expect(stepProblem(zero, 1)).toContain('στήλη');
    expect(stepProblem({ ...zero, def: toggleState(zero.def, 'yp') }, 1)).toBe('');
  });
  it('βήμα 3: ομάδα με όνομα και γραμμή, μόνο όταν οι γραμμές είναι ομάδες', () => {
    expect(stepProblem(zero, 2)).toBe('');
    const g = setBy(zero.def, 'group');
    expect(stepProblem({ ...zero, def: g }, 2)).toContain('ομάδα');
    const one = addGroup(g);
    expect(stepProblem({ ...zero, def: one }, 2)).toContain('όνομα');
    const ok = editGroup(one, 0, { rank: rankChoices(s)[0] });
    expect(stepProblem({ ...zero, def: ok }, 2)).toBe('');
    expect(stepProblem({ ...zero, def: editGroup(ok, 0, { name: ' ' }) }, 2)).toContain('όνομα');
  });
  it('firstProblem: κενό όταν όλα είναι σωστά, αλλιώς το πρώτο βήμα με πρόβλημα', () => {
    expect(firstProblem(zero)).toMatchObject({ step: 1 });
    expect(firstProblem({ ...zero, def: toggleState(zero.def, 'yp') })).toBeNull();
    expect(firstProblem({ ...zero, word: '' })).toMatchObject({ step: 0 });
    expect(firstProblem(newDraft(s, 'app', 'ΗΚΑΙ'))).toBeNull();
  });
});

describe('«Νέα ΗΚΑΙ»: αλλαγή έντυπου που υπάρχει (edit mode)', () => {
  const form = (): Report => ({ id: 'h1', name: 'ΗΚΑΙ ΑΣΚΗΣΗΣ', tpl: 't1', kind: 'blank', sheet: 'S', head: 3, cols: [], cells: [], pick: { from: 'all', mode: 'all', n: 4 }, sort: 'name', day: 'today', out: 'file', daily: true, hdId: 'follow', sigs: [{ id: 'g' } as never], dir: 'C:\\Χ', hk: { word: 'ΗΚΑΛ', ...fromApp(s) } } as Report);
  const tpl = { id: 't1', name: 'ΗΚΑΙ ΑΣΚΗΣΗΣ', file: 'old.xlsx', built: { land: false } as never, mtime: 1 };
  const withForm = () => { const st = structuredClone(s); st.settings.reports = [form(), { ...form(), id: 'h2', name: 'Άλλο', tpl: 't2' }]; st.settings.reportTpls = [tpl, { ...tpl, id: 't2' }]; return st; };

  it('draftOfForm: όνομα, λέξη, χαρτί και ορισμός από το έντυπο και το πρότυπό του', () => {
    const d = draftOfForm(form(), tpl)!;
    expect(d).toMatchObject({ name: 'ΗΚΑΙ ΑΣΚΗΣΗΣ', word: 'ΗΚΑΛ', land: false });
    expect(d.def.cols).toEqual(fromApp(s).cols);
    expect(draftOfForm(form(), undefined)!.land).toBe(true);
    expect(draftOfForm({ ...form(), hk: undefined }, tpl)).toBeNull();
    expect(draftOfForm({ ...form(), hk: { who: 'all', cols: [], rows: { by: 'rank' }, totals: {} } }, tpl)).toBeNull();
  });
  it('editTarget: το έντυπο με το πρότυπό του· άγνωστο id ή έντυπο χωρίς hk = null', () => {
    const st = withForm();
    expect(editTarget(st, 'h1')!.tpl!.id).toBe('t1');
    expect(editTarget(st, 'nope')).toBeNull();
    st.settings.reports![1] = { ...st.settings.reports![1], hk: undefined };
    expect(editTarget(st, 'h2')).toBeNull();
    expect(editTitle('ΗΚΑΛ', 1)).toBe('Άλλαξε την ΗΚΑΛ · Βήμα 2 από 5');
  });
  it('mergeHkForm κρατά όλα τα άλλα πεδία· replaceHkForm αλλάζει μόνο αυτό το έντυπο και το πρότυπό του', () => {
    const old = form();
    const built = { ...old, name: 'Νέο', hk: fromZero(), sheet: 'Ν', head: 5, cols: [{ c: 1, f: 'col', h: 'Α' }], cells: [], pick: { from: 'all', mode: 'all', n: 9 }, sigs: [], dir: undefined, hdId: undefined } as Report;
    const m = mergeHkForm(old, built, 't1');
    expect(m).toMatchObject({ id: 'h1', name: 'Νέο', sheet: 'Ν', head: 5, tpl: 't1', sigs: old.sigs, dir: 'C:\\Χ', hdId: 'follow', daily: true, day: 'today' });
    expect(m.hk).toEqual(fromZero());
    const st = withForm();
    const t2 = { id: 't1', name: 'Νέο', file: 'new.xlsx', mtime: 2 };
    const p = replaceHkForm(st.settings, m, t2);
    expect(p.reports!.map((x) => x.id)).toEqual(['h1', 'h2']);
    expect(p.reports![0]).toBe(m);
    expect(p.reports![1]).toBe(st.settings.reports![1]);
    expect(p.reportTpls!.map((t) => t.file)).toEqual(['new.xlsx', 'old.xlsx']);
    expect(replaceHkForm({ ...st.settings, reportTpls: [] }, m, t2).reportTpls).toEqual([t2]);
  });
});
