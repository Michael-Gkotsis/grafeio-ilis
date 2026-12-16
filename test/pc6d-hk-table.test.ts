// biome-ignore-all format: dense test code, one line per check
// PC.6d1: the definition of a «ΗΚΑΙ» table and its numbers. The totals agree with `hkaiCounts` of the same day. Fake names only.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { hkTableGrid, type HkGrid } from '../src/core/hkai/hkTable';
import { HK_T_COLS_MAX, readHkTable, type HkTableDef } from '../src/core/hkai/hkTableDef';
import { hkCheckLines } from '../src/core/reports/hkResolve';
import { absKeysOf, kolKeysOf } from '../src/core/people/hkRows';
import { fakeState } from './fixtures';

const D = '2026-11-17';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;
const pun = (s: AppState, pid: number) => run(s, { t: 'declare', cmd: { type: 'PUN', pids: [pid], from: D, to: D, kind: 'Κράτηση' } as never });

/** 20 soldiers (3 in rooms by the fixture), 6 cadre members, a penalty, a leave, a hospital, a duty in camp. */
function world(): AppState {
  let s = fakeState(20);
  const rows: [string, string, string][] = [
    ['ΙΛΧΟΣ', 'Ίλαρχοι', 'ΑΛΦΑ'], ['ΑΝΘΛΓΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι', 'ΒΗΤΑ'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΓΑΜΜΑ'],
    ['ΛΧΙΑΣ', 'Λοχίες', 'ΔΕΛΤΑ'], ['ΑΛΧΙΑΣ', 'Αρχιλοχίες', 'ΕΨΙΛΟΝ'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΖΗΤΑ'],
  ];
  for (const [rank, hk, last] of rows) s = run(s, { t: 'saveCadre', cadre: { rank, hk, last, first: 'ΔΟΚΙΜΗ' } });
  const [a, b, c] = s.cadreList;
  s = run(s, { t: 'addCadreAbs', abs: { cid: a.id, kind: 'ka', from: D, to: D } });
  s = run(s, { t: 'addCadreAbs', abs: { cid: b.id, kind: 'nos', from: D, to: D } });
  s = run(s, { t: 'addCadreAbs', abs: { cid: c.id, kind: 'yp', from: D, to: D } });
  return pun(pun(s, 3), 4);
}
const all = (s: AppState): HkTableDef => ({
  who: 'all',
  cols: [...kolKeysOf(s.settings.lists).filter((k) => k !== 'bl'), ...absKeysOf(s.settings.lists)].map((col) => ({ k: 'state' as const, col })),
  rows: { by: 'rank' },
  totals: { kolSum: true, absSum: true, avail: true, total: true, rowSums: true },
});
const rowOf = (g: HkGrid, label: string) => g.rows.find((r) => r.label === label)!;
const colAt = (g: HkGrid, t: string, key?: string) => g.cols.findIndex((c) => c.t === t && (!key || (c as { key?: string }).key === key));

describe('rank rows with every column equal the ΗΚΑΙ of the day', () => {
  const s = world();
  const g = hkTableGrid(s, all(s), D);
  const h = hkaiCounts(s, D);
  it('the general total, the prevented, the absent and the available are the numbers of hkaiCounts', () => {
    const grand = rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ');
    expect(grand.total).toBe(true);
    expect(grand.cells[colAt(g, 'total')]).toBe(h.total);
    expect(grand.cells[colAt(g, 'kolSum')]).toBe(h.kol);
    expect(grand.cells[colAt(g, 'absSum')]).toBe(h.apo);
    expect(grand.cells[colAt(g, 'avail')]).toBe(h.avail);
  });
  it('every rank row has its people and its columns', () => {
    for (const r of g.rows.filter((x) => !x.total)) {
      expect(r.cells[colAt(g, 'total')]).toBe(h.rank[r.label].n);
      for (const [k, v] of Object.entries(h.rank[r.label].c)) expect(r.cells[colAt(g, 'state', k)]).toBe(v);
    }
  });
  it('the three sums and the grand total add the rows; a number is never a sum of cells that were left out', () => {
    const sum = (label: string) => rowOf(g, label).cells[colAt(g, 'total')]!;
    const rows = g.rows.filter((x) => !x.total).map((x) => x.cells[colAt(g, 'total')]!);
    expect(sum('ΣΥΝ. ΑΞΚΩΝ') + sum('ΣΥΝ. ΥΠΑΞΚΩΝ') + sum('ΣΥΝ. ΟΠΛΙΤΩΝ')).toBe(h.total);
    expect(rows.reduce((a, b) => a + b, 0)).toBe(h.total);
    expect(rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ').sumOf!.length).toBe(3);
    expect(sum('ΣΥΝ. ΑΞΚΩΝ')).toBe(h.rank['Ίλαρχοι'].n + h.rank['Ανθυπίλαρχοι-Ανθλγοι'].n);
  });
  it('the bands cover the prevented and the absent columns, and the check counts everybody once', () => {
    expect(g.bands.map((b) => b.text)).toEqual(['ΚΩΛΥΟΜΕΝΟΙ', 'ΑΠΟΝΤΕΣ']);
    const k = g.bands[0], a = g.bands[1];
    expect(g.cols[k.from + k.span - 1].t).toBe('kolSum');
    expect(g.cols[a.from + a.span - 1].t).toBe('absSum');
    expect(g.heads).toHaveLength(g.cols.length + 1);
    expect(g.check).toMatchObject({ counted: 26, people: 26, missing: [], gone: [] });
    expect(hkCheckLines(g).ok).toBe('Κάθε άτομο της μέρας μετρά μία φορά: 26 από 26');
  });
});

describe('what the user left out', () => {
  const s = world();
  it('a state with people and no column is named, and still counts in the sum and the available', () => {
    const def = { ...all(s), cols: all(s).cols.filter((c) => !(c.k === 'state' && c.col === 'nos')) };
    const g = hkTableGrid(s, def, D);
    const h = hkaiCounts(s, D);
    expect(g.check.missing).toEqual([{ col: 'nos', name: 'Νοσοκομείο / 401 ΓΣΝΑ', n: 1 }]);
    expect(rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ').cells[colAt(g, 'absSum')]).toBe(h.apo);
    expect(rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ').cells[colAt(g, 'avail')]).toBe(h.avail);
    expect(hkCheckLines(g).warn[0]).toBe('Η «Νοσοκομείο / 401 ΓΣΝΑ» δεν είναι στήλη. Σήμερα έχει 1: μετρούν μόνο στα σύνολα.');
  });
  it('who: soldiers leaves the cadre out', () => {
    const g = hkTableGrid(s, { ...all(s), who: 'soldiers' }, D);
    expect(g.check.people).toBe(20);
    expect(rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ').cells[colAt(g, 'total')]).toBe(hkaiCounts(s, D).soldiers);
  });
  it('hideEmpty drops rank rows with nobody; the sums stay', () => {
    const g = hkTableGrid(s, { ...all(s), rows: { by: 'rank', hideEmpty: true } }, D);
    expect(g.rows.filter((r) => !r.total).every((r) => r.cells[colAt(g, 'total')]! > 0)).toBe(true);
    expect(g.rows.some((r) => r.label === 'ΣΥΝ. ΑΞΚΩΝ')).toBe(true);
    expect(g.rows.length).toBeLessThan(hkTableGrid(s, all(s), D).rows.length);
  });
  it('hideEmpty keeps a row with nobody when it has a hand-written cell, so the sum rows still add up', () => {
    const k = absKeysOf(s.settings.lists)[0];
    const m: AppState = { ...s, hkaiManual: { [D]: { cells: { Επίλαρχοι: { [k]: 2 } } } as never } };
    const g = hkTableGrid(m, { ...all(m), rows: { by: 'rank', hideEmpty: true } }, D);
    expect(rowOf(g, 'Επίλαρχοι').cells[colAt(g, 'state', k)]).toBe(2);
    const sum = rowOf(g, 'ΣΥΝ. ΑΞΚΩΝ'), at = colAt(g, 'absSum');
    expect(sum.sumOf!.reduce((a, j) => a + (g.rows[j].cells[at] || 0), 0)).toBe(sum.cells[at]);
  });
  it('a chosen own column that is gone is named and has no column', () => {
    const g = hkTableGrid(s, { ...all(s), cols: [...all(s).cols, { k: 'state', col: 'u9' }] }, D);
    expect(g.check.gone).toEqual(['u9']);
    expect(g.cols.some((c) => c.t === 'state' && c.key === 'u9')).toBe(false);
  });
});

describe('groups, rooms, companies', () => {
  const s = world();
  const base = { ...all(s), totals: { total: true, kolSum: true, absSum: true, avail: true } };
  it('a group of ΗΚΑΙ rows is ONE row; a row left in no group goes to «ΛΟΙΠΑ»; the grand total is the same', () => {
    const def: HkTableDef = { ...base, rows: { by: 'group', groups: [{ name: 'ΑΞΚΟΙ', ranks: ['Ίλαρχοι', 'Ανθυπίλαρχοι-Ανθλγοι'] }, { name: 'ΑΛΧΙΕΣ ΛΧΙΕΣ', ranks: ['Αρχιλοχίες', 'Λοχίες'] }] } };
    const g = hkTableGrid(s, def, D);
    const h = hkaiCounts(s, D);
    expect(g.rows.map((r) => r.label)).toEqual(['ΑΞΚΟΙ', 'ΑΛΧΙΕΣ ΛΧΙΕΣ', 'ΛΟΙΠΑ', 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ']);
    expect(g.rows[0].cells[0]).toBe(h.rank['Ίλαρχοι'].n + h.rank['Ανθυπίλαρχοι-Ανθλγοι'].n);
    expect(g.rows[3].cells[0]).toBe(h.total);
    expect(g.check.counted).toBe(g.check.people);
  });
  it('a row listed in two groups counts in the first one only', () => {
    const def: HkTableDef = { ...base, rows: { by: 'group', groups: [{ name: 'Α', ranks: ['Λοχίες'] }, { name: 'Β', ranks: ['Λοχίες', 'Αρχιλοχίες'] }] } };
    const g = hkTableGrid(s, def, D);
    expect(g.rows[0].cells[0]! + g.rows[1].cells[0]! + (g.rows.find((r) => r.label === 'ΛΟΙΠΑ')?.cells[0] ?? 0)).toBe(hkaiCounts(s, D).total);
  });
  it('room rows count the soldiers of each room, the cadre in «ΣΤΕΛΕΧΗ», only the general total', () => {
    const g = hkTableGrid(s, { ...base, rows: { by: 'room' } }, D);
    const rooms = new Set(s.people.map((p) => p.room));
    expect(g.rows.filter((r) => r.label.startsWith('Θ')).length).toBeGreaterThan(0);
    expect(g.rows.filter((r) => r.label.startsWith('Θ')).length).toBeGreaterThanOrEqual([...rooms].filter((r) => r != null).length);
    expect(rowOf(g, 'ΣΤΕΛΕΧΗ').cells[0]).toBe(6);
    expect(rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ').cells[0]).toBe(26);
    expect(g.rows.some((r) => r.label.startsWith('ΣΥΝ.'))).toBe(false);
    expect(g.bands).toHaveLength(2);
  });
  it('company rows: the own name in capitals, «ΧΩΡΙΣ ΛΟΧΟ» last before the cadre', () => {
    const t = { ...s, people: s.people.map((p, i) => ({ ...p, sub: i < 5 ? 'α΄ λόχος' : i < 9 ? 'Β΄ λόχος' : '' })) };
    const g = hkTableGrid(t, { ...base, rows: { by: 'company' } }, D);
    expect(g.rows.map((r) => r.label)).toEqual(['Α΄ ΛΟΧΟΣ', 'Β΄ ΛΟΧΟΣ', 'ΧΩΡΙΣ ΛΟΧΟ', 'ΣΤΕΛΕΧΗ', 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ']);
    expect(g.rows[0].cells[0]).toBe(5);
    expect(g.heads[0]).toBe('ΛΟΧΟΣ / ΙΛΗ');
  });
});

describe('values of the app', () => {
  it('a «val» column counts the people of the row that have the value, apart from the states', () => {
    const s = world();
    const def: HkTableDef = { who: 'all', cols: [{ k: 'val', val: { k: 'room', v: 1 }, head: 'Θ1' }], rows: { by: 'rank' }, totals: { total: true } };
    const g = hkTableGrid(s, def, D);
    const room1 = s.people.filter((p) => p.room === 1).length;
    expect(g.heads).toEqual(['ΒΑΘΜΟΣ', 'ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ', 'Θ1']);
    expect(rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ').cells[1]).toBe(room1);
  });
});

describe('formulas', () => {
  it('with formulas on the sum rows are SUM words over the rows they add, the band sums need EVERY state of the band', () => {
    const s = world();
    const g = hkTableGrid(s, { ...all(s), totals: { ...all(s).totals, formulas: true } }, D);
    const grand = rowOf(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ');
    const t = colAt(g, 'total') + 1;
    expect(grand.f![colAt(g, 'total')]).toMatch(new RegExp('^SUM\\(@' + t + '\\.\\d+(:@' + t + '\\.\\d+)?(,@' + t + '\\.\\d+(:@' + t + '\\.\\d+)?)*\\)$'));
    const leaf = g.rows.find((r) => !r.total)!;
    expect(leaf.f![colAt(g, 'kolSum')]).toMatch(/^SUM\(@\d+\.0:@\d+\.0\)$/);
    expect(leaf.f![colAt(g, 'avail')]).toBe('@' + t + '.0-@' + (colAt(g, 'absSum') + 1) + '.0');
    expect(leaf.f![colAt(g, 'total')]).toBeNull(); // a number: the people of the row
    const part = hkTableGrid(s, { ...all(s), cols: all(s).cols.filter((c) => !(c.k === 'state' && c.col === 'tim')), totals: { ...all(s).totals, formulas: true } }, D);
    expect(part.rows.find((r) => !r.total)!.f![colAt(part, 'kolSum')]).toBeNull(); // «Τιμ.» is no column: a SUM would be wrong
    expect(hkTableGrid(s, all(s), D).rows.every((r) => !r.f)).toBe(true);
  });
});

describe('the reader of a stored definition', () => {
  const good = (): HkTableDef => ({ word: 'ΗΚΑΙ', who: 'all', cols: [{ k: 'state', col: 'yp', head: 'Υπ' }, { k: 'val', val: { k: 'outs' } }], rows: { by: 'rank', hideEmpty: true }, totals: { total: true, formulas: true } });
  it('keeps a good definition exactly, also after JSON', () => {
    expect(readHkTable(JSON.parse(JSON.stringify(good())))).toEqual(good());
  });
  it('never throws; drops junk; null when nothing can be used', () => {
    for (const bad of [null, 3, 'x', [], {}, { ...good(), rows: null }, { ...good(), rows: { by: 'planet' } }, { ...good(), cols: [] }, { ...good(), cols: [{ k: 'state', col: '  ' }, { k: 'state', col: 'bl' }, { k: 'val', val: { k: 'room', v: 0 } }, 5] }, { ...good(), rows: { by: 'group', groups: [{ name: '', ranks: ['x'] }] } }])
      expect(readHkTable(bad)).toBeNull();
    const d = readHkTable({ ...good(), who: 'nobody', cols: [{ k: 'state', col: 'yp' }, { k: 'state', col: 'yp' }, { k: 'state', col: 'ka', head: 'ΑΒ{}\u0001'.repeat(30) }, { k: 'x' }], totals: { total: 1, kolSum: true, junk: true } })!;
    expect(d.who).toBe('all');
    expect(d.cols).toHaveLength(2);
    expect(d.cols[1].head!.length).toBe(40);
    expect([...d.cols[1].head!].every((ch) => ch !== '{' && ch !== '}' && ch.charCodeAt(0) >= 32)).toBe(true);
    expect(d.totals).toEqual({ kolSum: true });
  });
  it('limits: 24 columns, 40 groups, ranks of a group', () => {
    const cols = Array.from({ length: 30 }, (_, i) => ({ k: 'state', col: 'u' + (i + 1) }));
    expect(readHkTable({ ...good(), cols })!.cols).toHaveLength(HK_T_COLS_MAX);
    const groups = Array.from({ length: 60 }, (_, i) => ({ name: 'Ομάδα ' + i, ranks: ['Λοχίες'] }));
    expect(readHkTable({ ...good(), rows: { by: 'group', groups } })!.rows.groups).toHaveLength(40);
  });
});

describe('the value check of the reader is the rule of isValSrc', () => {
  it('both say the same for good and bad values', async () => {
    const { isValSrc } = await import('../src/core/people/hkInfoCols');
    const cases: unknown[] = [{ k: 'outs' }, { k: 'stay' }, { k: 'room', v: 3 }, { k: 'room', v: 0 }, { k: 'room', v: 1.5 }, { k: 'post', v: 'Α' }, { k: 'post', v: ' ' }, { k: 'svc', v: 'x' }, { k: 'svc' }, { k: 'zzz' }, null, 4];
    for (const val of cases) {
      const d = readHkTable({ who: 'all', cols: [{ k: 'val', val }], rows: { by: 'rank' }, totals: {} });
      expect(!!d).toBe(isValSrc(val));
    }
  });
});
