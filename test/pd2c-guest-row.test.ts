// biome-ignore-all format: dense test code, one line per check
// PD.2c1: the row «Στρατιώτες ΕΣΣΟ 2026 Δ΄» of the app's own ΗΚΑΙ / ΗΚΑΛ (only while a guest series is in).
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { guestRowName, withGuestRows } from '../src/core/hkai/hkGuestRows';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { hkRowsOf } from '../src/core/people/hkRows';
import { hkaiFront } from '../src/renderer/shared/lib/sheets/hkai';
import { fillHkai } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const D = '2026-11-17';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
const G2 = { s: 'Α' as const, y: 2027, from: '2027-01-05' };
const T = fs.readFileSync(path.join(__dirname, '..', 'templates', 'hkai.xlsx'));
// ids 1-10 organic, 11-13 series 2026 Δ΄ (id 12 in hospital), 14-15 series 2027 Α΄
function mk(over: Record<string, unknown> = {}, guests = [G]): AppState {
  const s0 = fakeState(15);
  const essos = (id: number) => (id > 13 ? '2027 Α΄' : id > 10 ? '2026 Δ΄' : '2026 Γ΄');
  return {
    ...s0,
    people: s0.people.map((p) => ({ ...p, active: true, essos: essos(p.id), rank: 'Στρατιώτης', origin: '' })),
    statuses: [{ id: 'h1', pid: 12, type: 'NOS', from: '2026-11-10', to: '2026-11-30' }],
    settings: { ...s0.settings, mode: 'unit', centreToo: true, guests, ...over } as never,
  };
}
const label = (s: AppState) => hkRowsOf(s.settings.lists);

describe('PD.2c1: hkaiCounts', () => {
  it('no guests: there is no `guest` key at all', () => {
    expect('guest' in hkaiCounts(mk({ centreToo: undefined }), D)).toBe(false);
  });
  it('guests: one row for each series, also counted inside «Στρατιώτες»', () => {
    const hk = hkaiCounts(mk(), D);
    expect(Object.keys(hk.guest!)).toEqual([guestRowName(G)]);
    expect(hk.guest![guestRowName(G)].n).toBe(3);
    expect(hk.guest![guestRowName(G)].c.nos).toBe(1);
  });
});

describe('PD.2c1: withGuestRows', () => {
  it('no guests: the same objects', () => {
    const s = mk({ centreToo: undefined }); const hk = hkaiCounts(s, D); const R = label(s);
    const w = withGuestRows(R, hk);
    expect(w.R).toBe(R); expect(w.rank).toBe(hk.rank);
  });
  it('one series: the row is right under «Στρατιώτες» and «Στρατιώτες» + guests = the old numbers', () => {
    const s = mk(); const hk = hkaiCounts(s, D); const w = withGuestRows(label(s), hk);
    const nco = w.R.nco; const i = nco.indexOf('Στρατιώτες');
    expect(nco[i + 1]).toBe('Στρατιώτες ΕΣΣΟ 2026 Δ΄'); expect(w.R.own.has(nco[i + 1])).toBe(true);
    const g = w.rank[nco[i + 1]]; const o = w.rank['Στρατιώτες']; const old = hk.rank['Στρατιώτες'];
    expect(o.n + g.n).toBe(old.n); expect(o.attached + g.attached).toBe(old.attached);
    for (const k of new Set([...Object.keys(o.c), ...Object.keys(g.c), ...Object.keys(old.c)])) expect((o.c[k] || 0) + (g.c[k] || 0)).toBe(old.c[k] || 0);
    expect(g.n).toBe(3); expect(o.n).toBe(old.n - 3);
    expect(hk.rank['Στρατιώτες'].n).toBe(old.n);   // the input is not changed
  });
  it('two series: two rows in the order of the settings', () => {
    const s = mk({}, [G, G2] as never); const w = withGuestRows(label(s), hkaiCounts(s, D));
    const i = w.R.nco.indexOf('Στρατιώτες');
    expect(w.R.nco.slice(i + 1)).toEqual(['Στρατιώτες ΕΣΣΟ 2026 Δ΄', 'Στρατιώτες ΕΣΣΟ 2027 Α΄']);
    expect(w.rank['Στρατιώτες ΕΣΣΟ 2027 Α΄'].n).toBe(2);
  });
  it('a series with nobody in the strength that day gets no row', () => {
    const s = mk({}, [G, G2] as never); const hk = hkaiCounts(s, D);
    const w = withGuestRows(label(s), { rank: hk.rank, guest: { ...hk.guest, 'Στρατιώτες ΕΣΣΟ 2027 Α΄': { n: 0, attached: 0, c: {} } } });
    expect(w.R.nco).toContain('Στρατιώτες ΕΣΣΟ 2026 Δ΄'); expect(w.R.nco).not.toContain('Στρατιώτες ΕΣΣΟ 2027 Α΄');
  });
});

async function sheetOf(s: AppState) {
  const wb = await Workbook.open((await fillHkai(T, s, D)).data);
  return { fr: await wb.sheet(0), wb };
}
const rowOf = (fr: Awaited<ReturnType<typeof sheetOf>>['fr'], text: string) => {
  for (let r = 1; r < 60; r++) if ((fr.get('A' + r) || '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().startsWith(text)) return r;
  return 0;
};

describe('PD.2c1: the paper', () => {
  for (const kind of ['ili', 'lochos'] as const) {
    it('the guest row is under «Στρατιώτες» with the guest numbers; the totals reach it (' + kind + ')', async () => {
      const s = mk({ unitKind: kind }); const hk = hkaiCounts(s, D);
      const { fr } = await sheetOf(s);
      const rs = rowOf(fr, 'ΣΤΡΑΤΙΩΤΕΣ'); const rg = rowOf(fr, 'ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ 2026 Δ΄');
      expect(rs).toBeGreaterThan(0); expect(rg).toBe(rs + 1);
      const cell = (c: string, r: number) => Number(fr.get(c + r) || 0);
      // one of the three guests is absent: the row holds 3 men; «Στρατιώτες» only the organic ones
      expect(cell('C', rg)).toBe(3); expect(cell('C', rs)).toBe(hk.rank['Στρατιώτες'].n - 3);
      const tot = rowOf(fr, 'ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ');
      expect(tot).toBe(rg + 1);
      for (const c of ['C', 'D', 'E']) expect(fr.formula(c + tot)).toBe('SUM(' + c + (rs - 6) + ':' + c + rg + ')');
      expect(fr.formula('G' + tot)).toContain(rg + ')');   // the thick-line and column totals follow the new last row
    });
  }
  it('the other labels stay as the form has them; only the guest row is written (in capitals)', async () => {
    const labels = async (s: AppState) => { const { fr } = await sheetOf(s); const out: string[] = []; for (let r = 1; r < 45; r++) out.push(fr.get('A' + r) || ''); return out; };
    const was = await labels(mk({ centreToo: undefined })); const now = await labels(mk());
    const at = was.indexOf('Στρατιώτες');
    expect(at).toBeGreaterThan(0); expect(was).toContain('Επίλαρχοι');
    expect(now.slice(0, at + 1)).toEqual(was.slice(0, at + 1));
    expect(now[at + 1]).toBe('ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ 2026 Δ΄');
    expect(now.slice(at + 2, at + 4)).toEqual(was.slice(at + 1, at + 3));
  });
  it('no guests: the same rows as before (no guest row, «Στρατιώτες» with everybody)', async () => {
    const s = mk({ centreToo: undefined }); const { fr } = await sheetOf(s);
    expect(rowOf(fr, 'ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ')).toBe(0);
    expect(Number(fr.get('C' + rowOf(fr, 'ΣΤΡΑΤΙΩΤΕΣ')))).toBe(hkaiCounts(s, D).rank['Στρατιώτες'].n);
  });
});

describe('PD.2c1: the screen shows the same rows', () => {
  it('a guest row appears on the screen sheet only with guests', () => {
    const txt = (s: AppState) => JSON.stringify(hkaiFront(s, D, hkaiCounts(s, D)));
    expect(txt(mk())).toContain('Στρατιώτες ΕΣΣΟ 2026 Δ΄');
    expect(txt(mk({ centreToo: undefined }))).not.toContain('ΕΣΣΟ 2026');
  });
});
