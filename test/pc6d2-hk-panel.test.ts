// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.6d2: the form page of «Έντυπα» knows a «ΗΚΑΙ» table (panel, words, tab name, kind change) and the preview never cuts it.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import type { HkTableDef } from '../src/core/hkai/hkTableDef';
import { absKeysOf, kolKeysOf } from '../src/core/people/hkRows';
import { pickText } from '../src/core/reports/picks';
import { newHkReport } from '../src/core/reports/hkForm';
import type { Report } from '../src/core/model/reportTypes';
import { buildTemplate, previewReport } from '../src/main/reports';
import { forBuild, rowsOf, withBuilt } from '../src/shared/reports';
import { NavCtx, type Nav } from '../src/renderer/shared/model';
import { HkPanel } from '../src/renderer/pages/reports/ui/build/HkPanel';
import { dropHk, hkName, hkOf, hkWhat } from '../src/renderer/pages/reports/model/hkWords';
import { tabName } from '../src/renderer/pages/reports/model/pageTables';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-17';
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
beforeAll(() => { (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); });

const s0 = fakeState(12);
const def = (formulas = true): HkTableDef => ({
  word: 'ΗΚΑΛ', who: 'all',
  cols: [...kolKeysOf(s0.settings.lists).filter((k) => k !== 'bl'), ...absKeysOf(s0.settings.lists)].map((col) => ({ k: 'state' as const, col })),
  rows: { by: 'rank' }, totals: { total: true, kolSum: true, absSum: true, avail: true, rowSums: true, ...(formulas ? { formulas: true } : {}) },
});
const form = (id = 'h1'): Report => newHkReport(s0, def(), { id, name: 'ΗΚΑΛ ΑΣΚΗΣΗΣ', day: D })!.form;

describe('the words of a ΗΚΑΙ table', () => {
  it('hkWhat says who, how many columns, rows by what and the totals', () => {
    expect(hkWhat({ ...def(), who: 'soldiers', cols: [{ k: 'state', col: 'yp' }], rows: { by: 'room' }, totals: { total: true } })).toBe('Μόνο στρατιώτες, 1 στήλη, μία γραμμή για κάθε θάλαμο, σύνολα με αριθμούς.');
    expect(hkWhat(def())).toMatch(/^Στρατιώτες και στελέχη, \d+ στήλες, μία γραμμή για κάθε βαθμό, σύνολα με τύπους\.$/);
    expect(hkWhat({ ...def(), totals: {} })).toContain('χωρίς σύνολα');
  });
  it('the name of the table, the table of a form, and the way back to a plain table', () => {
    const r = form();
    expect(hkName(def(), 'ΗΚΑΛ ΑΣΚΗΣΗΣ')).toBe('ΗΚΑΙ: ΗΚΑΛ ΑΣΚΗΣΗΣ');
    expect(hkName({ ...def(), word: undefined })).toBe('ΗΚΑΙ: ΗΚΑΙ');
    expect(tabName({ r, mode: 'build', build: null }, 0)).toBe('ΗΚΑΙ: ΗΚΑΛ ΑΣΚΗΣΗΣ');
    expect(hkOf(r, '')).toBe(r.hk);
    expect(dropHk(r, '').hk).toBeUndefined();
    const m = { ...r, more: [{ id: 'm1', kind: 'blank', hk: def(), pick: r.pick, cols: [] } as never] } as Report;
    expect(hkOf(m, 'm1')).toBeTruthy();
    expect(dropHk(m, 'm1').more![0]).not.toHaveProperty('hk');
    expect(dropHk(m, 'm1').hk).toBeTruthy();
    expect(pickText(r, s0)).toBe('Από ΗΚΑΙ: ΗΚΑΛ');
  });
});

describe('HkPanel', () => {
  const mount = async (el: React.ReactElement) => {
    const went: unknown[] = [];
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const nav = { view: 'reports', params: {}, go: (v: string, p?: unknown) => went.push([v, p]), set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (g: () => void) => g(), setDirty() {} } as unknown as Nav;
    await act(async () => { root!.render(React.createElement(NavCtx.Provider, { value: nav }, el)); });
    return went;
  };
  const text = () => document.body.textContent ?? '';
  it('says what the table is, has no column editor and the button goes to the wizard of the form', async () => {
    const went = await mount(React.createElement(HkPanel, { hk: def(), formId: 'h1' }));
    expect(text()).toContain('Από ΗΚΑΙ: ΗΚΑΛ');
    expect(text()).toContain('μία γραμμή για κάθε βαθμό');
    expect(text()).toContain('Οι στήλες, οι γραμμές και οι αριθμοί βγαίνουν από την ΗΚΑΙ της μέρας του εντύπου.');
    expect(document.querySelector('input,select,table')).toBeNull();
    await act(async () => { ([...document.querySelectorAll('button')].find((b) => b.textContent === 'Άλλαξε στον οδηγό') as HTMLButtonElement).click(); });
    expect(went).toEqual([['hkai', { hknew: 'h1' }]]);
  });
  it('a table 2, 3… has no button (the wizard edits the first table)', async () => {
    await mount(React.createElement(HkPanel, { hk: def() }));
    expect(document.querySelector('button')).toBeNull();
  });
});

describe('the preview of the form page', () => {
  let n = 0;
  const run = (st: AppState, c: Command) => apply(st, c, { today: D, newId: () => 'x' + ++n }).state;
  it('never cuts a ΗΚΑΙ table: the total rows stay and the counts agree', async () => {
    let s = fakeState(12);
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΙΛΧΟΣ', hk: 'Ίλαρχοι', last: 'ΑΛΦΑ', first: 'ΔΟΚΙΜΗ' } });
    const made = newHkReport(s, def(false), { id: 'h1', name: 'ΗΚΑΙ', day: D })!;
    const b = await buildTemplate(forBuild(made.build, made.form), 'blank');
    const r = { ...withBuilt(made.form, b, made.build), sigs: [] } as Report;
    const ids = rowsOf(s, r, D).map((x) => x.id);
    const pv = await previewReport(b.data, s, r, ids, D, 1, 5);
    expect(pv.counts).toHaveLength(1);
    expect(pv.counts![0].total).toBeGreaterThan(5);
    expect(pv.counts![0].shown).toBe(pv.counts![0].total);
    expect(pv.html).toContain('ΓΕΝΙΚΟ ΣΥΝΟΛΟ');
  });
});
