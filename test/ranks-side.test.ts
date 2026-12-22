// biome-ignore-all format: dense test code, one line per check
// PR 3 of the 2027 ranks: «Μετρά ως» (Αξιωματικός / Οπλίτης) of a rank. Fake names only.
import { describe, expect, it } from 'vitest';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { cadreSeatLimit } from '../src/core/duty/dutyIndex';
import { dutyOfficerList } from '../src/core/cadre/cadre';
import { dutyNcos } from '../src/core/cadre/dutyNcos';
import { isOff } from '../src/core/cadre/dutyCfg';
import { hdAuto } from '../src/core/forms/hd';
import { officerOrCivilian } from '../src/core/hkai/hkaiCadreChanges';
import { withMovedRows, baseRow, secondKey } from '../src/core/hkai/hkMovedRows';
import { hkTableGrid } from '../src/core/hkai/hkTable';
import type { HkTableDef } from '../src/core/hkai/hkTableDef';
import { hkRowsOf } from '../src/core/people/hkRows';
import { readRankSide, sideOfCadre, sideOfSoldier } from '../src/core/people/rankSide';
import type { AppState } from '../src/shared/domain';
import { ALL_ANTH, D, moved, run, world } from './support/ranks-side-world';

const AN = 'Ανθυπασπιστές';
const layout = (s: AppState) => { const h = hkaiCounts(s, D); return withMovedRows(hkRowsOf(s.settings.lists), h.rank, h.moved); };
const man = (s: AppState, last: string) => s.cadreList.find((c) => c.last === last)!;

describe('nothing stored', () => {
  const s = world();
  it('there is no `moved` key and the rows and numbers are the same objects', () => {
    const h = hkaiCounts(s, D);
    expect('moved' in h).toBe(false);
    const R = hkRowsOf(s.settings.lists); const m = withMovedRows(R, h.rank, h.moved);
    expect(m.R).toBe(R); expect(m.paper).toBe(R); expect(m.rank).toBe(h.rank); expect(m.gone).toEqual([]);
  });
  it('the group is the one of the ΗΚΑΙ row', () => {
    expect(s.cadreList.map((c) => sideOfCadre(s.settings.lists, c))).toEqual(['off', 'off', 'off', 'off', 'nco', 'nco']);
    expect(sideOfSoldier(s.settings.lists, s.people[0])).toBe('nco');
  });
  it('the reader keeps only real choices and never throws', () => {
    expect(readRankSide({ 'ΔΕΑ': 'nco', x: 'civ', y: 3, z: 'off' })).toEqual({ 'ΔΕΑ': 'nco', 'Ζ': 'off' });
    for (const bad of [null, 7, 'x', [], undefined]) expect(readRankSide(bad)).toEqual({});
  });
});

describe('the command', () => {
  it('stores only what differs from the default; the default clears the key; the history text says it', () => {
    let s = world();
    s = run(s, { t: 'setRankSide', rank: 'ΑΝΘΣΤΗΣ Α΄', side: 'off' });
    expect(s.settings.lists?.rankSide).toBeUndefined();
    s = moved(s, ['ΑΝΘΣΤΗΣ Α΄']);
    expect(Object.values(s.settings.lists!.rankSide!)).toEqual(['nco']);
    s = run(s, { t: 'setRankSide', rank: 'ΑΝΘΣΤΗΣ Α΄', side: 'off' });
    expect('rankSide' in s.settings.lists!).toBe(false);
  });
  it('a soldier rank, an unknown rank and a junk side are refused', () => {
    const s = world();
    for (const rank of ['ΣΤΡ', 'ΑΓΝΩΣΤΟΣ', '']) expect(() => run(s, { t: 'setRankSide', rank, side: 'off' })).toThrow();
    expect(() => run(s, { t: 'setRankSide', rank: 'ΛΧΙΑΣ', side: 'civ' as never })).toThrow();
  });
});

describe('the ΗΚΑΙ rows', () => {
  it('every ΑΝΘΣΤΗΣ → οπλίτης: the row moves to the top of the οπλίτες, nobody is counted twice', () => {
    const s0 = world(); const s = moved(s0, ALL_ANTH); const h = hkaiCounts(s, D); const m = layout(s);
    expect(h.moved![AN].n).toBe(3); expect(h.rank[AN]).toEqual(hkaiCounts(s0, D).rank[AN]);
    expect(m.R.off).not.toContain(AN); expect(m.R.nco[0]).toBe(AN); expect(m.gone.map((g) => g.key)).toEqual([AN]);
    expect([h.total, h.kol, h.apo, h.avail]).toEqual([hkaiCounts(s0, D).total, hkaiCounts(s0, D).kol, hkaiCounts(s0, D).apo, hkaiCounts(s0, D).avail]);
  });
  it('only ΑΝΘΣΤΗΣ Β΄: a second row of the same name, with only the moved people', () => {
    const s = moved(world(), ['ΑΝΘΣΤΗΣ Β΄']); const m = layout(s);
    expect(m.R.off).toContain(AN); expect(m.R.nco[0]).toBe(secondKey(AN)); expect(baseRow(m.R.nco[0])).toBe(AN);
    expect(m.rank[AN].n).toBe(1); expect(m.rank[secondKey(AN)].n).toBe(2);
    expect(m.rank[secondKey(AN)].c.nos).toBe(1); expect(m.rank[AN].c.ka).toBe(1); expect(m.gone).toEqual([]);
  });
  it('from the οπλίτες to the officers: the row goes last among them', () => {
    const m = layout(moved(world(), ['ΛΧΙΑΣ'], 'off'));
    expect(m.R.off[m.R.off.length - 1]).toBe('Λοχίες'); expect(m.R.nco).not.toContain('Λοχίες');
  });
});

describe('the other places', () => {
  const s0 = world(); const s = moved(s0, ALL_ANTH);
  it('the duty limit, «Μόνο αξιωματικοί» and the duty officers', () => {
    expect(cadreSeatLimit(s0, man(s0, 'ΒΗΤΑ')).base).toBe(3); expect(cadreSeatLimit(s, man(s, 'ΒΗΤΑ')).base).toBe(4);
    expect(isOff(s0, man(s0, 'ΒΗΤΑ'))).toBe(true); expect(isOff(s, man(s, 'ΒΗΤΑ'))).toBe(false);
  });
  it('the two back page lines of the ΗΚΑΙ', () => {
    const duty = (x: AppState) => ({ ...x, cadreAbs: [], cadreDuties: [], settings: { ...x.settings, cadreRoster: {} } }) as AppState;
    const on = (x: AppState) => run(x, { t: 'addCadreAbs', abs: { cid: man(x, 'ΒΗΤΑ').id, kind: 'yp', from: D, to: D } });
    const a = on(duty(s0)), b = on(duty(s));
    expect(dutyOfficerList(a, D).map((c) => c.last)).toEqual(['ΒΗΤΑ']); expect(dutyNcos(a, D)).not.toContain('ΒΗΤΑ');
    expect(dutyOfficerList(b, D)).toEqual([]); expect(dutyNcos(b, D)).toContain('ΒΗΤΑ');
  });
  it('the Ημερήσια Διαταγή writes his changes with the οπλίτες', () => {
    const out = (x: AppState) => ({ ...x, cadreList: x.cadreList.map((c) => (c.last === 'ΒΗΤΑ' ? { ...c, outOn: D } : c)) });
    expect(officerOrCivilian(s0.settings.lists)(man(s0, 'ΒΗΤΑ'))).toBe(true);
    expect(officerOrCivilian(s.settings.lists)(man(s, 'ΒΗΤΑ'))).toBe(false);
    const a = hdAuto(out(s0), D), b = hdAuto(out(s), D);
    const inAx = (d: typeof a) => JSON.stringify(d.ax).includes('ΒΗΤΑ');
    expect(inAx(a)).toBe(true); expect(inAx(b)).toBe(false); expect(JSON.stringify(b)).toContain('ΒΗΤΑ');
  });
  it('the own ΗΚΑΙ table: the three sums follow, the general total stays', () => {
    const def: HkTableDef = { who: 'all', cols: [{ k: 'state', col: 'nos' }], rows: { by: 'rank' }, totals: { total: true, rowSums: true } };
    const grid = (x: AppState) => hkTableGrid(x, def, D);
    const val = (x: AppState, label: string) => grid(x).rows.find((r) => r.label === label)?.cells[0] ?? 0;
    for (const one of [ALL_ANTH, ['ΑΝΘΣΤΗΣ Β΄']]) {
      const x = moved(s0, one); const n = one.length === 2 ? 3 : 2;
      expect(val(x, 'ΣΥΝ. ΑΞΚΩΝ')).toBe((val(s0, 'ΣΥΝ. ΑΞΚΩΝ') as number) - n);
      expect(val(x, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ')).toBe(val(s0, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ'));
      expect(grid(x).check).toMatchObject({ counted: grid(s0).check.counted, people: grid(s0).check.people });
    }
    expect(grid(moved(s0, ['ΑΝΘΣΤΗΣ Β΄'])).rows.filter((r) => r.label === AN)).toHaveLength(2);
  });
});
