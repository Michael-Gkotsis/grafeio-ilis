// biome-ignore-all format: dense test code, one line per check
// PF.3: the ΕΣΣΟ row on the unit's own ΗΚΑΙ (the map with the pseudo row key `esso:<y>|<s>`) and on «ΗΚΑΙ από το μηδέν». Fake names only.
import { describe, expect, it } from 'vitest';
import { hkaiClassify, hkaiCounts } from '../src/core/duty/hkaiCount';
import { guestKeyLabel, guestRowKey, guestRowName, readGuestKey } from '../src/core/esso/guestSplit';
import { mapValues, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { asRowRule, HkEngine, type RowRule } from '../src/core/excel-in/hkRules';
import { headGuesser, hkUnshown } from '../src/core/excel-in/cellMapHk';
import { buildLexicon } from '../src/core/excel-in/lexicon';
import { hkTableGrid, type HkGrid } from '../src/core/hkai/hkTable';
import type { HkTableDef } from '../src/core/hkai/hkTableDef';
import { rowText } from '../src/core/excel-in/cellMapHkDraft';
import { absKeysOf, hkRowsOf, kolKeysOf } from '../src/core/people/hkRows';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const D = '2026-11-17';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
const G2 = { s: 'Α' as const, y: 2027, from: '2027-01-05' };
const KG = guestRowKey(G), KG2 = guestRowKey(G2);
// ids 1-10 organic, 11-13 series 2026 Δ΄ (id 12 in hospital), 14-15 series 2027 Α΄
function mk(over: Record<string, unknown> = {}, guests: { s: 'Α' | 'Β' | 'Γ' | 'Δ'; y: number; from: string }[] = [G]): AppState {
  const s0 = fakeState(15);
  const essos = (id: number) => (id > 13 ? '2027 Α΄' : id > 10 ? '2026 Δ΄' : '2026 Γ΄');
  return {
    ...s0,
    people: s0.people.map((p) => ({ ...p, active: true, essos: essos(p.id), rank: 'Στρατιώτης', origin: '' })),
    statuses: [{ id: 'h1', pid: 12, type: 'NOS', from: '2026-11-10', to: '2026-11-30' }],
    settings: { ...s0.settings, mode: 'unit', centreToo: true, guests, ...over } as never,
  };
}
const eng = (s: AppState, rules: RowRule[]) => new HkEngine(hkaiClassify(s, D), buildLexicon({ lists: s.settings.lists }), {}, rules);
const SOL: RowRule = { keys: ['Στρατιώτες'] };
const TOTAL = { t: 'force' } as const;

describe('PF.3: the key', () => {
  it('guestRowKey / readGuestKey / guestKeyLabel', () => {
    expect(KG).toBe('esso:2026|Δ');
    expect(readGuestKey(KG)).toEqual({ y: 2026, s: 'Δ' });
    expect(readGuestKey('Στρατιώτες')).toBeNull();
    expect(guestKeyLabel(KG)).toBe(guestRowName(G)); expect(guestKeyLabel('Στρατιώτες')).toBeNull();
  });
  it('an old reader keeps the key (asRowRule)', () => {
    expect(asRowRule({ keys: [KG] })).toEqual({ keys: [KG] });
  });
  it('HkWho has `g` only with guests', () => {
    expect(hkaiClassify(mk(), D).who.filter((w) => w.g).map((w) => w.p!.id)).toEqual([11, 12, 13]);
    expect(hkaiClassify(mk({ centreToo: undefined }), D).who.some((w) => 'g' in w)).toBe(false);
  });
});

describe('PF.3: the engine', () => {
  const s = mk();
  const guestRule: RowRule = { keys: [KG] };
  it('a total of every soldier row saved before the ΕΣΣΟ row keeps the guests (review fix)', () => {
    const all: RowRule = { keys: [...hkRowsOf(s.settings.lists).nco] };
    const e = eng(s, [SOL, guestRule, all]); const e0 = eng(s, [SOL, all]);
    expect(e.count(all, TOTAL)).toBe(e0.count(all, TOTAL));
    expect(e.count(SOL, TOTAL)).toBe(e0.count(SOL, TOTAL) - 3);
  });
  it('a map with the esso key: guests in their row, «Στρατιώτες» without them, the sum is the same', () => {
    const e = eng(s, [SOL, guestRule]); const e0 = eng(s, [SOL]);
    expect(e.count(guestRule, TOTAL)).toBe(3);
    expect(e.count(SOL, TOTAL) + e.count(guestRule, TOTAL)).toBe(e0.count(SOL, TOTAL));
    expect(e.count(guestRule, { t: 'state', keys: ['nos'] })).toBe(1);
  });
  it('a map with no esso key counts as today (guests inside «Στρατιώτες»)', () => {
    const e = eng(s, [SOL]);
    expect(e.count(SOL, TOTAL)).toBe(hkaiCounts(s, D).rank['Στρατιώτες'].n);
    expect(e.count(guestRule, TOTAL)).toBe(0);
  });
  it('a guest of series Y stays in «Στρατιώτες» when the map has only esso:X', () => {
    const s2 = mk({}, [G, G2]); const rule: RowRule = { keys: [KG] };
    const e = eng(s2, [SOL, rule]);
    expect(e.count(rule, TOTAL)).toBe(3);
    expect(e.count(SOL, TOTAL)).toBe(hkaiCounts(s2, D).rank['Στρατιώτες'].n - 3);   // series 2027 (2 men) are still inside
    expect(e.cls.who.filter((w) => w.g === KG2).every((w) => e.matches(SOL, w))).toBe(true);
  });
  it('a row «Όλοι» that lists the esso key counts the guests too', () => {
    const e = eng(s, [{ keys: ['Στρατιώτες', KG] }, guestRule]);
    expect(e.count({ keys: ['Στρατιώτες', KG] }, TOTAL)).toBe(e.cls.who.filter((w) => w.row === 'Στρατιώτες').length);
  });
  it('an old reader (no esso keys known) puts the guests in «Στρατιώτες» and 0 in the row', () => {
    const old = (x: HkEngine, r: RowRule) => x.cls.who.filter((w) => r.keys.includes(w.row)).length;   // the rule of main before PF.3
    expect(old(eng(s, []), SOL)).toBe(hkaiCounts(s, D).rank['Στρατιώτες'].n);
    expect(old(eng(s, []), { keys: [KG] })).toBe(0);
  });
  it('mapValues and hkUnshown', () => {
    const slots: MapSlot[] = [
      { ref: 'B2', t: 'count', row: SOL, col: TOTAL }, { ref: 'B3', t: 'count', row: { keys: [KG] }, col: TOTAL },
    ];
    const map = { sheet: 'S', slots } as unknown as CellMap;
    const v = mapValues(s, D, map);
    const old = hkaiCounts(s, D).rank['Στρατιώτες'].n;
    expect(v[1].value).toBe(3); expect(v[0].value).toBe(old - 3);
    const only = mapValues(s, D, { sheet: 'S', slots: [slots[0]] } as unknown as CellMap);
    expect(only[0].value).toBe(old);
    // guests counted in their row are shown, not «unshown»; without the esso row they are inside «Στρατιώτες», also shown
    expect(hkUnshown(s, D, map).rows.filter((r) => r.key === 'Στρατιώτες')).toEqual([]);
    const lonely = { sheet: 'S', slots: [slots[1]] } as unknown as CellMap;   // only the esso row: the organic men have no cell
    expect(hkUnshown(s, D, lonely).rows.find((r) => r.key === 'Στρατιώτες')?.n).toBe(old - 3);
  });
});

describe('PF.3: the screen words', () => {
  it('headGuesser proposes the guest row only with guests', () => {
    const one = headGuesser(mk().settings);
    expect(one('ΕΣΣΟ')).toEqual({ t: 'who', row: { keys: [KG] } });
    expect(one('ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ')).toEqual({ t: 'who', row: { keys: [KG] } });
    const two = headGuesser(mk({}, [G, G2]).settings);
    expect(two('ΕΣΣΟ 2027 Α΄')).toEqual({ t: 'who', row: { keys: [KG2] } });
    expect(two('ΕΣΣΟ')).toBeNull();
    const none = headGuesser(mk({ centreToo: undefined }).settings);
    expect(none('ΕΣΣΟ')).toBeNull();
    expect(none('Στρατιώτες')).toEqual({ t: 'who', row: { keys: ['Στρατιώτες'] } });
  });
  it('rowText names the guest row', () => {
    expect(rowText({ keys: [KG] }, mk().settings)).toBe('Στρατιώτες ΕΣΣΟ 2026 Δ΄');
  });
});

describe('PF.3: hkTableGrid', () => {
  const def = (by: 'rank' | 'group' | 'room' | 'company'): HkTableDef => ({
    who: 'all',
    cols: [...kolKeysOf(mk().settings.lists).filter((k) => k !== 'bl'), ...absKeysOf(mk().settings.lists)].map((col) => ({ k: 'state' as const, col })),
    rows: by === 'group' ? { by, groups: [{ name: 'ΟΠΛΙΤΕΣ', ranks: ['Στρατιώτες', 'Δεκανείς'] }] } : { by },
    totals: { kolSum: true, absSum: true, avail: true, total: true, rowSums: true },
  } as HkTableDef);
  const row = (g: HkGrid, l: string) => g.rows.find((r) => r.label === l);
  const tot = (g: HkGrid) => g.cols.findIndex((c) => c.t === 'total');
  for (const by of ['rank', 'group'] as const) {
    it('by ' + by + ': a row after «Στρατιώτες», the men leave it, the totals stay', () => {
      const s = mk(); const g = hkTableGrid(s, def(by), D); const off = hkTableGrid(mk({ centreToo: undefined }), def(by), D);
      const at = g.rows.findIndex((r) => r.label === guestRowName(G));
      expect(at).toBeGreaterThan(0);
      if (by === 'rank') expect(g.rows[at - 1].label).toBe('Στρατιώτες');
      expect(g.rows[at].cells[tot(g)]).toBe(3);
      const home = by === 'rank' ? row(g, 'Στρατιώτες')! : row(g, 'ΟΠΛΙΤΕΣ')!; const homeOff = by === 'rank' ? row(off, 'Στρατιώτες')! : row(off, 'ΟΠΛΙΤΕΣ')!;
      expect(home.cells[tot(g)]! + 3).toBe(homeOff.cells[tot(off)]);
      expect(row(g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ')!.cells).toEqual(row(off, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ')!.cells);
      expect(g.check.counted).toBe(off.check.counted);
    });
  }
  it('by rank: the guests count in ΣΥΝ. ΟΠΛΙΤΩΝ', () => {
    const s = mk(); const g = hkTableGrid(s, def('rank'), D); const off = hkTableGrid(mk({ centreToo: undefined }), def('rank'), D);
    expect(row(g, 'ΣΥΝ. ΟΠΛΙΤΩΝ')!.cells).toEqual(row(off, 'ΣΥΝ. ΟΠΛΙΤΩΝ')!.cells);
  });
  it('a series with no men that day has no row; two series two rows', () => {
    const g0 = hkTableGrid(mk({}, [G, { s: 'Β', y: 2030, from: '2030-01-01' }]), def('rank'), D);
    expect(g0.rows.filter((r) => r.label.startsWith('Στρατιώτες ΕΣΣΟ')).length).toBe(1);
    const g2 = hkTableGrid(mk({}, [G, G2]), def('rank'), D);
    expect(g2.rows.filter((r) => r.label.startsWith('Στρατιώτες ΕΣΣΟ')).length).toBe(2);
  });
  it('room and company rows are unchanged; no guests = same grid as without the setting', () => {
    for (const by of ['room', 'company'] as const) expect(hkTableGrid(mk(), def(by), D)).toEqual(hkTableGrid(mk({ centreToo: undefined }), def(by), D));
    expect(hkTableGrid(mk({ centreToo: undefined }), def('rank'), D).rows.some((r) => r.label.includes('ΕΣΣΟ'))).toBe(false);
    expect(hkRowsOf(mk().settings.lists).nco).toContain('Στρατιώτες');
  });
});
