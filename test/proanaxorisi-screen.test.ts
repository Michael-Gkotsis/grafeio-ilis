// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Προαναχώρηση άδειας: οθόνες Άδειες και πεδίο «Προαναχώρηση» (react-dom/server, χωρίς DOM). Μόνο ψεύτικα ονόματα.
import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/renderer/shared/lib/clock', async orig => ({ ...(await orig<typeof import('../src/renderer/shared/lib/clock')>()), useNowMin: () => 600, useNowSec: () => 0, useClock: () => 0 }));
import { renderToString } from 'react-dom/server';
import React from 'react';
import type { AppState } from '../src/shared/domain';
import { NavCtx, StoreCtx } from '../src/renderer/store';
import { LeavesTab } from '../src/renderer/screens/leaves';
import { PreField } from '../src/renderer/entities/status';
import { fakeState } from './fixtures';

const D = '2026-11-28';
const store = (state: AppState): any => ({ state, audit: [], boot: {}, today: D, tomorrow: '2026-11-29', run: async () => null, undo: async () => {}, undoMark: () => ({ label: '', fn() {} }), refresh: async () => {}, sync: async () => {} });
const nav: any = { view: 'leaves', params: {}, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
const page = (state: AppState, C: React.ComponentType<any>, props: object = {}) => {
  const g = globalThis as any; const had = g.window;
  g.window = { innerHeight: 800, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) };
  try { return renderToString(React.createElement(StoreCtx.Provider, { value: store(state) }, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(C, props)))); }
  finally { if (had === undefined) delete g.window; else g.window = had; }
};
const txt = (h: string) => h.replace(/<!-- -->/g, '');
const leave = (x: object = {}) => { const s = fakeState(4); s.statuses = [{ id: 'l1', pid: 1, type: 'LEAVE', kind: 'Κανονική', from: '2026-11-30', to: '2026-12-07', fromTime: '14:00', toTime: '22:00', leaveFrom: '2026-12-01', ...x } as any]; return s; };

describe('προαναχώρηση: οθόνες', () => {
  it('Άδειες: οι μέρες της άδειας από την επίσημη πρώτη μέρα και η προαναχώρηση με ώρα', () => {
    const h = txt(page(leave(), LeavesTab));
    expect(h).toContain('Τρί 01/12'); expect(h).toContain('Δευ 07/12'); expect(h).toContain('προαναχώρηση Δευ 30/11 14:00');
    expect(h).not.toContain('αναχώρηση 14:00');
  });
  it('Άδειες χωρίς προαναχώρηση: όπως πριν', () => {
    const h = txt(page(leave({ leaveFrom: undefined }), LeavesTab));
    expect(h).toContain('Δευ 30/11'); expect(h).not.toContain('προαναχώρηση'); expect(h).toContain('αναχώρηση 14:00');
  });
  it('πεδίο Προαναχώρηση: κλειστό μόνο το τικ· ανοιχτό με μέρα και ώρα και την εξήγηση', () => {
    const off = page(fakeState(1), PreField, { id: 't', first: '2026-12-01', to: '2026-12-07', on: false, date: '', time: '', onChange() {} });
    expect(off).toContain('Προαναχώρηση'); expect(off).not.toContain('Ημερομηνία προαναχώρησης');
    const on = txt(page(fakeState(1), PreField, { id: 't', first: '2026-12-01', to: '2026-12-07', on: true, date: '2026-11-30', time: '14:00', onChange() {} }));
    expect(on).toContain('Ημερομηνία προαναχώρησης'); expect(on).toContain('Ώρα προαναχώρησης'); expect(on).toContain('7 ημέρες'); expect(on).toContain('παρών');
    expect(on).not.toMatch(/undefined|\[object|NaN/);
    const noTime = txt(page(fakeState(1), PreField, { id: 't', first: '2026-12-01', to: '2026-12-07', on: true, date: '2026-11-30', time: '', onChange() {} }));
    expect(noTime).toContain('λείπει όλη τη μέρα');
  });
});
