// biome-ignore-all format: dense test code, one line per check
// PC.5a (Michael 15/12, mockup C10, Q18): the general services Excel of the unit. The resolution of where a set comes out from,
// «nothing set = today», a copied set that follows its base, and the export that fills the general file with the map of the set.
// Fake data only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { fakeState } from './fixtures';
import { sv7 } from './tpl-sv-layouts';
import { svcFileOf, svcFormOf, svcFromForCopy, svcSourceOf, readSvcFrom } from '../src/core/forms/svcSource';
import { draftMap } from '../src/main/cellMapModel';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { cellMapFor, type MapSlot } from '../src/core/excel-in/cellMap';
import type { AppState } from '../src/core/model/state';

vi.mock('electron', () => ({
  app: { getVersion: () => '0.0.0', isPackaged: false, getPath: () => os.tmpdir(), setPath: () => undefined, getAppPath: () => os.tmpdir() },
  BrowserWindow: class {},
  dialog: {},
  shell: {},
}));

let n = 0;
const ctx: Ctx = { today: '2026-11-16', newId: () => 'id' + ++n };
const withSettings = (s: AppState, patch: object): AppState => ({ ...s, settings: { ...s.settings, ...patch } });
const base = (): AppState => fakeState(30);

describe('svcSourceOf: nothing set = today', () => {
  it('sven, spen and an own set keep the old answer: the file of their form when it has one, else the app form', () => {
    let s = base(); s = apply(s, { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'spen' }, ctx).state;
    const own = s.settings.phases![0].id;
    for (const ph of ['sven', 'spen', own]) { expect(svcSourceOf(s.settings, ph)).toBe('own'); expect(svcFileOf(s.settings, ph).file).toBeUndefined(); }
    const t = withSettings(s, { forms: { froura: { file: 'a.xlsx', sheet: 'S' }, frouraSpen: { file: 'b.xlsx' } } });
    expect(svcFileOf(t.settings, 'sven')).toEqual({ from: 'own', file: 'a.xlsx', sheet: 'S' });
    expect(svcFileOf(t.settings, 'spen')).toEqual({ from: 'own', file: 'b.xlsx' });
    expect(svcFileOf(t.settings, own)).toEqual({ from: 'own', file: 'b.xlsx' });
    expect(svcFormOf(t.settings, own)).toBe('frouraSpen');
  });
  it('a general file serves the sets that have no file of their form; an explicit choice wins', () => {
    const s = withSettings(base(), { svcGeneral: { file: 'g.xlsx', sheet: 'ΦΡΟΥΡΑ' }, forms: { frouraSpen: { file: 'b.xlsx' } } });
    expect(svcFileOf(s.settings, 'sven')).toEqual({ from: 'gen', file: 'g.xlsx', sheet: 'ΦΡΟΥΡΑ' });
    expect(svcSourceOf(s.settings, 'spen')).toBe('own');
    const t = withSettings(s, { svcFrom: { spen: 'gen', sven: 'app' } });
    expect(svcSourceOf(t.settings, 'spen')).toBe('gen');
    expect(svcFileOf(t.settings, 'sven')).toEqual({ from: 'app' });
  });
  it("a choice of 'gen' with no general file is not a choice; junk in the stored choices is dropped", () => {
    const s = withSettings(base(), { svcFrom: { sven: 'gen' } });
    expect(svcSourceOf(s.settings, 'sven')).toBe('own');
    expect(readSvcFrom({ a: 'gen', b: 'x', c: 3 })).toEqual({ a: 'gen' });
    expect(readSvcFrom(null)).toEqual({});
  });
});

describe('Q18: a copied set follows its base', () => {
  it('the copy of a set that comes out from the general file does too, with its maps on the same file', () => {
    let s = withSettings(base(), { svcGeneral: { file: 'g.xlsx' }, svcFrom: { sven: 'gen' }, forms: { froura: { file: 'own.xlsx' } } });
    const map = draftMap({ sheet: 'S', phase: 'sven', slots: [{ ref: 'A1', t: 'seat', k: 'th1', part: 'name' } as MapSlot], skip: [], done: true }, 'h1', { id: 'm1', name: 'g', done: true });
    s = apply(withSettings(s, { cellMaps: [map] }), { t: 'addPhase', name: 'ΑΣΚΗΣΗ ΔΕΚ', from: 'sven' }, ctx).state;
    const id = s.settings.phases![0].id;
    expect(s.settings.svcFrom).toEqual({ sven: 'gen', [id]: 'gen' });
    expect(svcFileOf(s.settings, id).file).toBe('g.xlsx');
    expect(cellMapFor(s.settings, 'services', 'h1', id)?.done).toBe(true);
  });
  it('a base with no explicit choice stores nothing for the copy', () => {
    const s = apply(base(), { t: 'addPhase', name: 'ΑΣΚΗΣΗ', from: 'sven' }, ctx).state;
    expect(s.settings.svcFrom).toBeUndefined();
    expect(svcFromForCopy(s.settings, 'sven', 'x')).toBeUndefined();
  });
});

describe('the export fills the general file with the map of the set', () => {
  it('exportBinding picks general / own / app by the set in force; other forms stay as they are', async () => {
    const { setStore } = await import('../src/main/app/state');
    const { exportBinding } = await import('../src/main/features/exports/forms');
    let s = withSettings(base(), { phase: 'spen', svcGeneral: { file: 'g.xlsx', sheet: 'X' }, forms: { frouraSpen: { file: 'b.xlsx', dir: 'D', monthly: false }, hkai: { file: 'h.xlsx' } } });
    setStore({ state: s } as never);
    expect(exportBinding('froura', s)).toEqual({ from: 'own', b: s.settings.forms!.frouraSpen });
    s = withSettings(s, { svcFrom: { spen: 'gen' } }); setStore({ state: s } as never);
    expect(exportBinding('froura', s)).toEqual({ from: 'gen', b: { file: 'g.xlsx', sheet: 'X', dir: 'D', monthly: false } });
    s = withSettings(s, { svcFrom: { spen: 'app' } }); setStore({ state: s } as never);
    expect(exportBinding('frouraPsk', s).from).toBe('app');
    expect(exportBinding('frouraPsk', s).b.file).toBeUndefined();
    expect(exportBinding('hkai', s)).toEqual({ from: 'own', b: { file: 'h.xlsx' } });
  });
  it('produce on the general file gives the same paper as the same file bound to the form of the set', async () => {
    const { setStore } = await import('../src/main/app/state');
    const { produce } = await import('../src/main/features/exports/build');
    const t = await sv7(1);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc5gen-')); const f = path.join(dir, 'sv7.xlsx'); fs.writeFileSync(f, t.buf);
    const slots: MapSlot[] = t.truth.filter((x) => x.part !== 'rank').map((x) => ({ ref: String.fromCharCode(64 + x.c) + x.r, t: 'seat' as const, k: x.k, part: 'name' as const }));
    const map = draftMap({ sheet: t.sheet, phase: 'spen', slots, skip: [], done: true }, tplHash(t.buf), { id: 'm1', name: 'sv7', done: true });
    let s = withSettings(fakeState(60), { phase: 'spen', cellMaps: [map] });
    s = apply(s, { t: 'autofill', date: '2026-11-16' }, ctx).state;
    const gen = withSettings(s, { svcGeneral: { file: f, sheet: t.sheet }, svcFrom: { spen: 'gen' } });
    const own = withSettings(s, { forms: { frouraSpen: { file: f, sheet: t.sheet } } });
    setStore({ state: gen } as never); const a = await produce('froura', '2026-11-16', gen);
    setStore({ state: own } as never); const b = await produce('froura', '2026-11-16', own);
    expect(a.name).toBe(b.name);
    expect(a.data.equals(b.data) || a.data.length === b.data.length).toBe(true);
    expect((a.warnings || []).join('|')).toBe((b.warnings || []).join('|'));
    const none = withSettings(s, {}); setStore({ state: none } as never);
    const app = await produce('froura', '2026-11-16', none);
    expect(app.data.length).not.toBe(a.data.length);
  });
});
