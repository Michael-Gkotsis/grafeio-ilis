// @vitest-environment jsdom
// biome-ignore-all format: dense test code, like the other cell-map tests
// PC.4a (mockup C8): «Χάρτης…» opened by «Νέα υπηρεσία» with a pending copy: the rows of a service are copied for the new one when the form is loaded,
// the banner says it, nothing is saved and the unit's file is not written. Fake data only.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { sv7 } from './tpl-sv-layouts';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, mapModelOf } from '../src/main/cellMapModel';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { previewOf } from '../src/main/features/print/formPreview';
import type { MapSlot, RowOp } from '../src/core/excel-in/cellMap';
import { mapServices } from '../src/core/excel-in/cellMapEdit';
import type { AppState } from '../src/core/model/state';
import { CellMapDialog } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';
import { mapIdle, waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
const D2 = '2026-11-16'; let seq = 0; const ctx: Ctx = { today: D2, newId: () => 'u' + ++seq };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc4map-'));

describe('«Χάρτης…» με νέα υπηρεσία που περιμένει γραμμές', () => {
  it('φορτώνει το σετ, αντιγράφει τις γραμμές της «Όπως η υπηρεσία…» μία φορά, λέει τι έγινε, και δεν αποθηκεύει τίποτα', async () => {
    let s: AppState = fakeState(60); s = { ...s, settings: { ...s.settings, phase: 'spen' } }; s = apply(s, { t: 'autofill', date: D2 }, ctx).state;
    const t = await sv7(1); const f = path.join(dir, 'sv7.xlsx'); fs.writeFileSync(f, t.buf); const before = fs.readFileSync(f);
    const svcs = mapServices(s, 'spen'); const th = svcs.find((x) => x.seats.some((y) => y.k === 'th1'))!; const tae = svcs.find((x) => x.seats.some((y) => y.k === 'tae'))!;
    const slots: MapSlot[] = t.truth.filter((x) => x.part !== 'rank').map((x) => ({ ref: String.fromCharCode(64 + x.c) + x.r, t: 'seat' as const, k: x.k, part: 'name' as const }));
    const map = draftMap({ sheet: t.sheet, phase: 'spen', slots, skip: [], done: true }, tplHash(t.buf), { id: 'm1', name: 'sv7', done: true });
    s = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state;
    const asked: { phase?: string; ops?: RowOp[] }[] = []; const saved: unknown[] = [];
    const screen = async (o?: { phase?: string; ops?: RowOp[] }): Promise<MapScreen> => { const { model, buf } = await mapModelOf(f, s, 'spen', undefined, o?.ops); return { ...model, phases: [{ id: 'spen', name: 'ΣΠΕΝ' }], pv: await previewOf({ name: 'sv7.xlsx', data: buf }, undefined, model.sheet) }; };
    (window as any).api = { mapModel: async (_f: string, o?: { phase?: string; ops?: RowOp[] }) => { asked.push({ phase: o?.phase, ops: o?.ops }); return screen(o); }, mapTry: async () => ({ ok: false, error: 'x' }), mapSave: async (...a: unknown[]) => { saved.push(a); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D2, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const pending = { phase: 'spen', name: tae.label, like: th.value };
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'frouraSpen', pending, onClose() {} })))); });
    await waitUntil(() => document.body.textContent?.includes('μπήκε στο έντυπο της μονάδας') ?? false, 'το μήνυμα της νέας υπηρεσίας');
    await waitUntil(mapIdle, 'το παράθυρο ησύχασε');
    // the first load asks the set of the pending copy; the copy is asked ONCE, below the last row of the look service
    expect(asked[0].phase).toBe('spen');
    const thRows = t.truth.filter((x) => ['th1', 'th2', 'th3', 'th4'].includes(x.k) && x.part === 'full').map((x) => x.r);
    const op = { t: 'copy', r: Math.min(...thRows), n: 4, to: Math.max(...thRows), times: 1, svc: tae.value };
    expect(asked.filter((x) => x.ops?.length)).toHaveLength(1);
    expect(asked[asked.length - 1].ops).toEqual([op]);
    expect(document.body.textContent).toContain('Η «' + tae.label + '» μπήκε στο έντυπο της μονάδας: 4 νέες γραμμές κάτω από τη ' + op.to + ', όπως η «' + th.label + '».');
    expect(document.body.textContent).toContain('Δέξου όλες');
    expect(saved).toHaveLength(0);
    expect(fs.readFileSync(f).equals(before)).toBe(true);
  });
});
