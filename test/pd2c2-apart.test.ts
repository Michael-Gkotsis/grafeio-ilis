// biome-ignore-all format: dense test code, one line per check
// PD.2c2: «Χωριστή ΗΚΑΛ για την ΕΣΣΟ»: two papers in one file (the unit's and the ΕΣΣΟ's), the screen sheet, the card switch.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import fs from 'fs';
import path from 'path';
import { apartViews } from '../src/core/hkai/hkApart';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { postsOn } from '../src/core/duty/posts';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { hkaiBack, hkaiFront } from '../src/renderer/shared/lib/sheets/hkai';
import { fillHkai } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { SETTINGS_DESK } from '../src/core/org/deskMap';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import * as H from './support/screens-harness';
import { CentreCard } from '../src/renderer/pages/settings/ui/sections/CentreCard';
import { apartCmd } from '../src/renderer/pages/settings/model/centreView';
import { FIELD_TIPS } from '../src/renderer/shared/lib/fieldTips';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const D = '2026-11-17';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
const G2 = { s: 'Α' as const, y: 2027, from: '2027-01-05' };
const T = fs.readFileSync(path.join(__dirname, '..', 'templates', 'hkai.xlsx'));
// ids 1-10 organic, 11-13 series 2026 Δ΄ (id 12 in hospital, id 11 arrives on D), 14-15 series 2027 Α΄
function mk(over: Record<string, unknown> = {}, guests = [G] as { s: 'Δ' | 'Α'; y: number; from: string }[]): AppState {
  const s0 = fakeState(15);
  const essos = (id: number) => (id > 13 ? '2027 Α΄' : id > 10 ? '2026 Δ΄' : '2026 Γ΄');
  return {
    ...s0,
    people: s0.people.map((p) => ({ ...p, active: true, essos: essos(p.id), rank: 'Στρατιώτης', origin: '', ...(p.id === 11 ? { last: 'ΞΕΝΟΣΤΕΣΤ', inOn: D } : {}) })),
    statuses: [{ id: 'h1', pid: 12, type: 'NOS', from: '2026-11-10', to: '2026-11-30' }],
    settings: { ...s0.settings, mode: 'unit', centreToo: true, essoApart: true, guests, cadre: { ...s0.settings.cadre, Επίλαρχοι: 2 }, ...over } as never,
  };
}
const without = (s: AppState, ids: number[]): AppState => ({ ...s, people: s.people.filter((p) => !ids.includes(p.id)), statuses: s.statuses.filter((x) => !ids.includes(x.pid)), settings: { ...s.settings, centreToo: undefined, essoApart: undefined } });
const norm = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
async function book(s: AppState, opts = {}) { const r = await fillHkai(T, s, D, opts); const wb = await Workbook.open(r.data); return { r, wb, names: wb.sheetNames() }; }
type Sh = Awaited<ReturnType<Workbook['sheet']>>;
const rowOf = (fr: Sh, text: string) => { for (let r = 1; r < 60; r++) if (norm(fr.get('A' + r) || '').startsWith(norm(text))) return r; return 0; };
const num = (fr: Sh, c: string, r: number) => Number(fr.get(c + r) || 0);
const cells = (fr: Sh) => { const out: string[] = []; for (let r = 1; r <= 45; r++) for (const c of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P']) out.push(String(fr.get(c + r) ?? '') + '|' + String(fr.formula(c + r) ?? '')); return out; };
async function textOf(wb: Workbook, name: string): Promise<string> { return (await wb.values(name, 400, 40)).flat().map((v) => String(v ?? '')).join('\n'); }

describe('PD.2c2: apartViews', () => {
  it('off, or no guest in strength: null', () => {
    expect(apartViews(mk({ essoApart: undefined }), D)).toBeNull();
    expect(apartViews(mk({ centreToo: undefined }), D)).toBeNull();
    const s = mk(); expect(apartViews({ ...s, people: s.people.filter((p) => p.id <= 10) }, D)).toBeNull();
  });
  it('one series: the unit view has no guest, the ΕΣΣΟ view only guests and no cadre; the state is not changed', () => {
    const s = mk(); const before = JSON.stringify(s); const v = apartViews(s, D)!;
    expect(v.unit.people.map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 15]);
    expect(v.esso.people.map((p) => p.id)).toEqual([11, 12, 13]);
    expect(v.esso.settings.centreToo).toBeUndefined(); expect(v.unit.settings.centreToo).toBe(true);
    expect(Object.values(v.esso.settings.cadre).every((n) => n === 0)).toBe(true);
    expect(v.names).toEqual(['ΕΣΣΟ 2026 Δ΄', 'ΕΣΣΟ 2026 Δ΄ (2)']);
    expect(JSON.stringify(s)).toBe(before);
  });
  it('two series: the ΕΣΣΟ view keeps the PD.2c1 rows; names «ΕΣΣΟ» / «ΕΣΣΟ (2)»', () => {
    const v = apartViews(mk({}, [G, G2]), D)!;
    expect(v.esso.settings.centreToo).toBe(true); expect(v.names).toEqual(['ΕΣΣΟ', 'ΕΣΣΟ (2)']);
    expect(Object.keys(hkaiCounts(v.esso, D).guest!).length).toBe(2);
  });
  it('the key is decided for the desks and travels with the guests', () => { expect(SETTINGS_DESK.essoApart).toBe(SETTINGS_DESK.guests); });
});

describe('PD.2c2: the file', () => {
  it('switch off, or no guests: two sheets, the same cells as PD.2c1', async () => {
    const off = await book(mk({ essoApart: undefined })); expect(off.names.length).toBe(2);
    const none = await book(mk({ centreToo: undefined })); expect(none.names.length).toBe(2);
    expect(rowOf(await off.wb.sheet(0), 'ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ 2026')).toBeGreaterThan(0);   // PD.2c1: the guest row, no second paper
    const noGuestState = mk({ centreToo: undefined, essoApart: undefined });
    const was = await book(noGuestState);
    expect(cells(await none.wb.sheet(0))).toEqual(cells(await was.wb.sheet(0)));
    const bare = await fillHkai(T, mk({ essoApart: undefined, centreToo: undefined }), D);
    const withSwitch = await fillHkai(T, mk({ centreToo: undefined }), D);
    expect(withSwitch.data.equals(bare.data)).toBe(true);
  });
  for (const kind of ['ili', 'lochos'] as const) {
    it('on + one series: 4 sheets; sheet 1 = the unit alone, sheet 3 = the 3 guests (' + kind + ')', async () => {
      const s = mk({ unitKind: kind }); const { names, wb, r } = await book(s);
      expect(names.length).toBe(4); expect(names[2]).toBe('ΕΣΣΟ 2026 Δ΄'); expect(names[3]).toBe('ΕΣΣΟ 2026 Δ΄ (2)');
      const unitOnly = await book(without(s, [11, 12, 13]));
      const u = await wb.sheet(names[0]); const base = await unitOnly.wb.sheet(0);
      expect(rowOf(u, 'ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ')).toBe(0);
      expect(cells(u)).toEqual(cells(base));                                  // the unit paper = the paper of a unit with no guest
      const rg = rowOf(u, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ'); expect(u.formula('C' + rg)).toBe(base.formula('C' + rg));
      const e = await wb.sheet(names[2]); const rs = rowOf(e, 'ΣΤΡΑΤΙΩΤΕΣ');
      expect(rowOf(e, 'ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ')).toBe(0);
      expect(num(e, 'C', rs)).toBe(3); expect(num(e, 'C', rs)).toBe(hkaiCounts(apartViews(s, D)!.esso, D).rank['Στρατιώτες'].n);
      if (kind === 'ili') { expect(num(u, 'C', rowOf(u, 'ΕΠΙΛΑΡΧΟΙ'))).toBe(2); expect(num(e, 'C', rowOf(e, 'ΕΠΙΛΑΡΧΟΙ'))).toBe(0); }   // no cadre on the ΕΣΣΟ paper
      expect(r.sheet).toBe(names[0]); expect(r.warnings.length).toBeGreaterThanOrEqual(0);
      // the hospital column of the guest in hospital is written on sheet 3 only
      const hosp = Object.values(hkaiCounts(apartViews(s, D)!.esso, D).rank['Στρατιώτες'].c).reduce((a, b) => a + b, 0);
      expect(hosp).toBe(1);
    });
  }
  it('on + two series: sheet 3 has the two series rows and «Στρατιώτες» 0', async () => {
    const s = mk({}, [G, G2]); const { names, wb } = await book(s);
    expect(names).toHaveLength(4); expect(names[2]).toBe('ΕΣΣΟ'); expect(names[3]).toBe('ΕΣΣΟ (2)');
    const e = await wb.sheet(names[2]); const r1 = rowOf(e, 'ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ 2026'); const r2 = rowOf(e, 'ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ 2027');
    expect(r1).toBeGreaterThan(0); expect(r2).toBe(r1 + 1);
    expect(num(e, 'C', r1)).toBe(3); expect(num(e, 'C', r2)).toBe(2); expect(num(e, 'C', rowOf(e, 'ΣΤΡΑΤΙΩΤΕΣ'))).toBe(0);
  });
  it('page set-up: the extra sheets keep their print area, and the file opens again', async () => {
    const { r } = await book(mk());
    const JSZip = (await import('jszip')).default; const z = await JSZip.loadAsync(r.data);
    const wbx = await z.file('xl/workbook.xml')!.async('string');
    expect((wbx.match(/_xlnm\.Print_Area/g) || []).length).toBe(4);
    for (const f of Object.keys(z.files).filter((n) => /worksheets\/sheet_m/.test(n))) expect(await z.file(f)!.async('string')).toMatch(/<pageSetup|<pageMargins/);
  });
  it('back pages: the unit paper does not name the guest who arrived; the ΕΣΣΟ paper does (ΕΓΓΡΑΦΕΣ)', async () => {
    const { wb, names } = await book(mk());
    const unit = await textOf(wb, names[1]); const esso = await textOf(wb, names[3]);
    expect(unit).not.toContain('ΞΕΝΟΣΤΕΣΤ'); expect(esso).toContain('ΞΕΝΟΣΤΕΣΤ');
    const off = await book(mk({ essoApart: undefined })); expect(await textOf(off.wb, off.names[1])).toContain('ΞΕΝΟΣΤΕΣΤ');
  });
  it('a guest on a duty seat: neither paper crashes or writes «undefined»', async () => {
    const s = mk(); const posts = postsOn(s.settings, D); expect(posts.length).toBeGreaterThan(1);
    const withSeats: AppState = { ...s, guards: { [D]: { [posts[0].k]: 11, [posts[1].k]: 1 } } };
    const { wb, names } = await book(withSeats);
    for (const n of names) { const t = await textOf(wb, n); expect(t).not.toContain('undefined'); expect(t).not.toContain('[object'); }
    // the seat of the organic man is counted on the unit paper only; the guest's on the ΕΣΣΟ paper only
    const v = apartViews(withSeats, D)!;
    expect(Object.values(v.unit.guards[D])).toEqual([1]); expect(Object.values(v.esso.guards[D])).toEqual([11]);
  });
  it('`single`: one paper even with the switch on (the back sheet of an own ΗΚΑΙ form)', async () => {
    const { names } = await book(mk(), { single: true }); expect(names).toHaveLength(2);
  });
});

describe('PD.2c2: the screen', () => {
  it('with the switch on, the screen sheet is the unit paper', () => {
    const s = mk(); const base = without(s, [11, 12, 13]);
    const txt = (x: AppState) => JSON.stringify(hkaiFront(x, D, hkaiCounts(x, D)));
    expect(txt(s)).toBe(txt(base)); expect(txt(s)).not.toContain('ΕΣΣΟ 2026');
    expect(txt(mk({ essoApart: undefined }))).toContain('Στρατιώτες ΕΣΣΟ 2026 Δ΄');
    expect(JSON.stringify(hkaiBack(s, D))).toBe(JSON.stringify(hkaiBack(base, D)));
  });
});

const ctx: Ctx = { today: D, newId: () => 'p1' };
describe('PD.2c2: the card', () => {
  let world: H.World;
  beforeAll(async () => { H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld(); });
  const html = (s: AppState) => H.renderIn({ ...world, state: s, store: { ...world.store, state: s } }, 'templates', { tab: 'unit' }, createElement(CentreCard as never));
  const card = (over: Record<string, unknown>, essoOf: (id: number) => string): AppState => { const s0 = fakeState(30); return { ...s0, people: s0.people.map((p) => ({ ...p, essos: essoOf(p.id) })), settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G], ...over } as never }; };
  it('the switch shows only with a guest soldier in strength (and follows the unit kind word)', () => {
    expect(html(card({}, (id) => (id > 20 ? '2026 Δ΄' : '2026 Γ΄')))).toContain('Χωριστή ΗΚΑΙ για την ΕΣΣΟ');
    expect(html(card({}, (id) => (id > 20 ? '2026 Δ΄' : '2026 Γ΄')))).toContain('βγαίνει σε δύο χαρτιά στο ίδιο αρχείο');
    expect(html(card({ unitKind: 'lochos' }, (id) => (id > 20 ? '2026 Δ΄' : '2026 Γ΄')))).toContain('Χωριστή ΗΚΑΛ για την ΕΣΣΟ');
    expect(html(card({}, () => '2026 Γ΄'))).not.toContain('Χωριστή ΗΚΑ');
    expect(html(card({ centreToo: undefined }, (id) => (id > 20 ? '2026 Δ΄' : '2026 Γ΄')))).not.toContain('Χωριστή ΗΚΑ');
  });
  it('one press = ONE setSettings command, one undo; off removes the key', () => {
    const s = card({}, (id) => (id > 20 ? '2026 Δ΄' : '2026 Γ΄'));
    expect(apartCmd(true)).toMatchObject({ t: 'setSettings', settings: { essoApart: true } });
    const on = apply(s, apartCmd(true), ctx); expect(on.state.settings.essoApart).toBe(true);
    expect(apply(on.state, apartCmd(false) as Command, ctx).state.settings.essoApart).toBeUndefined();
    expect((FIELD_TIPS as Record<string, string>)['centre.apart']).toBeTruthy();
  });
});
