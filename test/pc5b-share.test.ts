// biome-ignore-all format: dense test code, one line per check
// PC.5b (mockup C11): the map of the general services Excel: one layout, the seats of each set. Fake data only.
import { describe, expect, it } from 'vitest';
import { fakeState } from './fixtures';
import type { AppState } from '../src/core/model/state';
import type { CellMap, MapSlot, RowOp } from '../src/core/excel-in/cellMap';
import type { SvcOpt } from '../src/core/excel-in/cellMapEdit';
import { genSets } from '../src/core/forms/svcSource';
import { hideFor, opsExtend, otherSets, sameNameProps, setMarks, shareInto, sharePlan, sharedOf, staleSets, staleText } from '../src/core/excel-in/cellMapShare';
import { handleSetCellMap } from '../src/core/commands/handlers/cellMap';

const settingsWith = (s: AppState, patch: object): AppState => ({ ...s, settings: { ...s.settings, ...patch } });
const gen = (s: AppState) => settingsWith(s, { svcGeneral: { file: '/x/ΓΕΝΙΚΟ.xlsx', sheet: 'ΦΡΟΥΡΑ' }, svcFrom: { sven: 'gen', spen: 'gen' } });
const seat = (ref: string, k: string): MapSlot => ({ ref, t: 'seat', k, part: 'name' });
const text = (ref: string, t: string, k?: string): MapSlot => ({ ref, t: 'text', text: t, ...(k ? { k } : {}) }) as MapSlot;
const map = (phase: string, slots: MapSlot[], extra: Partial<CellMap> = {}): CellMap => ({ id: 'm-' + phase, kind: 'services', phase, name: 'ΓΕΝΙΚΟ', sheet: 'ΦΡΟΥΡΑ', hash: 'h1', done: true, slots, skip: [], ...extra });
const svc = (value: string, label: string, keys: string[]): SvcOpt => ({ value, label, seats: keys.map((k) => ({ k, label: k })) });

describe('σετ του γενικού αρχείου', () => {
  it('genSets: τα σετ και των δύο εντύπων που βγαίνουν από το γενικό αρχείο· χωρίς γενικό αρχείο κανένα', () => {
    const s = fakeState(10);
    expect(genSets(s.settings)).toEqual([]);
    expect(genSets(gen(s).settings).map((x) => x.id)).toEqual(expect.arrayContaining(['sven', 'spen']));
    expect(genSets(settingsWith(gen(s), { svcFrom: { sven: 'gen', spen: 'app' } }).settings).map((x) => x.id)).toEqual(['sven']);
  });
  it('sharedOf: κοινά είναι τα κείμενα και οι θέσεις στελεχών· ατομικά οι θέσεις και τα κείμενα με θέση', () => {
    const m = map('sven', [seat('B2', 'a1'), seat('B3', 'cd:x'), text('A1', 'ΤΙΤΛΟΣ'), text('C2', '{svc}', 'a1')]);
    expect(sharedOf(m).map((x) => x.ref)).toEqual(['B3', 'A1']);
  });
  it('opsExtend: οι παλιές αλλαγές πρέπει να είναι οι πρώτες των νέων', () => {
    const del: RowOp = { t: 'del', r: 5, n: 1 }; const cp: RowOp = { t: 'copy', r: 2, n: 1, to: 2 };
    expect(opsExtend([], [del])).toBe(true); expect(opsExtend([del], [del, cp])).toBe(true);
    expect(opsExtend([cp], [del, cp])).toBe(false); expect(opsExtend([del, cp], [del])).toBe(false);
  });
});

describe('shareInto και sharePlan', () => {
  it('το άλλο σετ παίρνει τα κοινά, κρατά τις θέσεις, skip και done· το κελί με θέση του κερδίζει', () => {
    const src = map('sven', [seat('B2', 's1'), text('A1', 'ΤΙΤΛΟΣ'), text('B9', 'ΚΟΙΝΟ'), seat('C5', 'cd:y')], { keep: ['Z1'], dnBoth: true });
    const other = map('spen', [seat('B9', 'p1'), seat('B4', 'p2'), text('A1', 'ΠΑΛΙΟ')], { skip: ['p3'], done: false });
    const r = shareInto(src, other, { id: 'n', phase: 'spen' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const at = (ref: string) => r.map.slots.find((x) => x.ref === ref);
    expect(at('A1')).toMatchObject({ t: 'text', text: 'ΤΙΤΛΟΣ' }); expect(at('B9')).toMatchObject({ t: 'seat', k: 'p1' }); expect(at('B4')).toMatchObject({ k: 'p2' });
    expect(at('B2')).toBeUndefined(); expect(at('C5')).toMatchObject({ k: 'cd:y' });
    expect(r.map).toMatchObject({ id: 'm-spen', done: false, skip: ['p3'], keep: ['Z1'], dnBoth: true });
  });
  it('οι νέες αλλαγές γραμμών μετακινούν τις θέσεις του άλλου σετ και μπαίνουν στον χάρτη του', () => {
    const del: RowOp = { t: 'del', r: 3, n: 1 }; const src = map('sven', [], { ops: [del] });
    const r = shareInto(src, map('spen', [seat('B2', 'p1'), seat('B6', 'p2'), seat('B3', 'p3')]), { id: 'n', phase: 'spen' });
    expect(r.ok && r.map.slots.map((x) => x.ref + x.t).sort()).toEqual(['B2seat', 'B5seat']);
    expect(r.ok && r.map.ops).toEqual([del]);
  });
  it('άλλες αλλαγές γραμμών ή άλλο φύλλο: ο χάρτης δεν αλλάζει και το σετ ονομάζεται', () => {
    const src = map('sven', [], { ops: [{ t: 'del', r: 3, n: 1 }] });
    const bad = map('spen', [], { ops: [{ t: 'del', r: 9, n: 1 }] });
    expect(shareInto(src, bad, { id: 'n', phase: 'spen' })).toEqual({ ok: false, why: 'ops' });
    expect(shareInto(src, map('spen', [], { sheet: 'Άλλο' }), { id: 'n', phase: 'spen' })).toEqual({ ok: false, why: 'sheet' });
    const s = settingsWith(gen(fakeState(10)), { cellMaps: [bad] });
    const stale = staleSets(s.settings, { hash: 'h1', phase: 'sven', sheet: 'ΦΡΟΥΡΑ', ops: src.ops });
    expect(stale.map((x) => x.id)).toEqual(['spen']);
    expect(staleText(stale)).toContain('έχει άλλες αλλαγές γραμμών: άνοιξέ το και αποθήκευσέ το ξανά.');
    expect(sharePlan(s.settings, src, () => 'z').stale.map((x) => x.id)).toEqual(['spen']);
  });
  it('σετ χωρίς χάρτη παίρνει νέο χάρτη με τα κοινά, όχι έτοιμο, χωρίς θέσεις', () => {
    const s = gen(fakeState(10));
    const src = map('sven', [seat('B2', 's1'), text('A1', 'Τ')]);
    const plan = sharePlan(s.settings, src, () => 'new-id');
    const spen = plan.also.find((x) => x.phase === 'spen');
    expect(spen).toMatchObject({ id: 'new-id', done: false, hash: 'h1', slots: [{ ref: 'A1' }] });
    expect(plan.stale).toEqual([]);
  });
  it('η εντολή setCellMap με `also` γράφει όλους τους χάρτες σε ένα βήμα και κρατά τα υπόλοιπα', () => {
    const s0 = fakeState(10); const old = map('sven', [text('A1', 'ΠΑΛΙΟ')]);
    const s1 = handleSetCellMap(settingsWith(s0, { cellMaps: [old] }), { t: 'setCellMap', map: map('sven', [text('A1', 'ΝΕΟ')]), also: [map('spen', [text('A1', 'ΝΕΟ')], { id: 'x' })], text: 't' }).state;
    expect((s1.settings.cellMaps || []).map((x) => x.id).sort()).toEqual(['m-sven', 'x']);
  });
});

describe('μαρκαρίσματα και προτάσεις', () => {
  it('setMarks: ✓ για έτοιμο χάρτη και οι θέσεις χωρίς απάντηση κάθε σετ', () => {
    const s = settingsWith(gen(fakeState(10)), { cellMaps: [map('sven', [seat('B2', 'a1')])] });
    const svcs = (ph: string) => (ph === 'sven' ? [svc('blk:a', 'ΠΥΛΗ', ['a1', 'a2'])] : [svc('blk:p', 'ΠΥΛΗ', ['p1'])]);
    const marks = setMarks(s.settings, 'h1', svcs);
    expect(marks.find((x) => x.id === 'sven')).toMatchObject({ done: true, open: 1 });
    expect(marks.find((x) => x.id === 'spen')).toMatchObject({ done: false, open: 1 });
  });
  it('sameNameProps: προτείνει το κελί της θέσης με το ίδιο όνομα υπηρεσίας και τον ίδιο αριθμό θέσης (χωρίς τόνους και κεφαλαία)', () => {
    const other = { map: map('sven', [seat('B2', 'a1'), seat('B3', 'a2')]), svcs: [svc('blk:a', 'Πύλη', ['a1', 'a2'])] };
    const mine = [svc('blk:p', 'ΠΥΛΗ', ['p1', 'p2', 'p3'])];
    const props = sameNameProps(mine, [], [], [other]);
    expect(props.map((x) => x.ref + (x as { k: string }).k)).toEqual(['B2p1', 'B3p2']);
    expect(sameNameProps(mine, [seat('B2', 'p1')], [], [other]).map((x) => x.ref)).toEqual(['B3']);
    expect(sameNameProps([svc('blk:q', 'ΑΛΛΗ', ['q1'])], [], [], [other])).toEqual([]);
    expect(sameNameProps(mine, [], [{ t: 'del', r: 9, n: 1 }], [{ ...other, map: { ...other.map, ops: [{ t: 'del', r: 1, n: 1 }] } }])).toEqual([]);
  });
  it('sameNameProps: οι νέες αλλαγές γραμμών του σετ μετακινούν το κελί', () => {
    const other = { map: map('sven', [seat('B6', 'a1')]), svcs: [svc('blk:a', 'ΠΥΛΗ', ['a1'])] };
    expect(sameNameProps([svc('blk:p', 'ΠΥΛΗ', ['p1'])], [], [{ t: 'del', r: 2, n: 1 }], [other]).map((x) => x.ref)).toEqual(['B5']);
  });
  it('otherSets και hideFor: «Τίποτα σε αυτό το σετ» μόνο για γραμμή ενός άλλου σετ που το ανοιχτό σετ δεν έχει', () => {
    const s = settingsWith(gen(fakeState(10)), { cellMaps: [map('spen', [seat('B7', 'p1')])] });
    const others = otherSets(s.settings, 'h1', 'sven', (ph) => (ph === 'spen' ? [svc('blk:p', 'ΜΑΓΕΙΡΕΙΟ', ['p1'])] : []));
    expect(others).toHaveLength(1);
    const rowOf = (ref: string) => Number(ref.slice(1));
    expect(hideFor(7, [svc('blk:a', 'ΠΥΛΗ', ['a1'])], [], others, rowOf)).toBe('blk:p');
    expect(hideFor(7, [svc('blk:a', 'ΠΥΛΗ', ['a1'])], [seat('C7', 'a1')], others, rowOf)).toBeNull();
    expect(hideFor(7, [svc('blk:p', 'ΜΑΓΕΙΡΕΙΟ', ['x'])], [], others, rowOf)).toBeNull();
    expect(hideFor(8, [], [], others, rowOf)).toBeNull();
  });
});
