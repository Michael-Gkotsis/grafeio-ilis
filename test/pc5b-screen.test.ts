// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PC.5b (mockup C11): the switch of the sets on the screen «Χάρτης…» of the general Excel, and «Τίποτα σε αυτό το σετ».
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { AppState } from '../src/core/model/state';
import { mapServices } from '../src/core/excel-in/cellMapEdit';
import type { CellMap, MapSlot } from '../src/core/excel-in/cellMap';
import type { SetMark } from '../src/core/excel-in/cellMapShare';
import type { MapScreen } from '../src/shared/ipc/cellMap';
import { SetSwitch } from '../src/renderer/features/cell-map/ui/SetSwitch';
import { liveMarks, markText } from '../src/renderer/features/cell-map/model/setSwitch';
import { nothingFor } from '../src/renderer/features/cell-map/model/nothing';

const env = globalThis as unknown as Record<string, unknown>;
env.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => { (window as unknown as Record<string, unknown>).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); });
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
const marks: SetMark[] = [{ id: 'sven', name: 'ΣΒΕΝ', done: true, open: 0 }, { id: 'ask', name: 'ΑΣΚΗΣΗ ΔΕΚ', done: false, open: 5 }];

async function show(want: string | null, calls: string[]) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const props = { marks, active: 'sven', want, onGo: (id: string) => calls.push('go:' + id), onSave: () => calls.push('save'), onDiscard: () => calls.push('discard'), onStay: () => calls.push('stay') };
  await act(async () => { root!.render(React.createElement(SetSwitch, props)); });
}

describe('ο διακόπτης των σετ', () => {
  it('γράφει «Σετ υπηρεσιών:», ✓ στο έτοιμο σετ και «· N» στο σετ με θέσεις χωρίς απάντηση', async () => {
    const calls: string[] = []; await show(null, calls);
    const t = document.body.textContent || '';
    expect(t).toContain('Σετ υπηρεσιών:'); expect(t).toContain('ΣΒΕΝ ✓'); expect(t).toContain('ΑΣΚΗΣΗ ΔΕΚ · 5');
    await act(async () => { btn(/ΑΣΚΗΣΗ/)!.click(); });
    expect(calls).toEqual(['go:ask']);
    expect(document.body.textContent).not.toContain('δεν αποθηκεύτηκαν');
  });
  it('με αλλαγές που δεν αποθηκεύτηκαν ρωτά με τρεις απαντήσεις', async () => {
    const calls: string[] = []; await show('ask', calls);
    expect(document.body.textContent).toContain('Οι αλλαγές του ΣΒΕΝ δεν αποθηκεύτηκαν.');
    for (const re of [/^Αποθήκευση$/, /^Χωρίς αποθήκευση$/, /^Μένω εδώ$/]) await act(async () => { btn(re)!.click(); });
    expect(calls).toEqual(['save', 'discard', 'stay']);
  });
  it('liveMarks μετρά από το προσχέδιο του ανοιχτού σετ· markText βάζει ✓ μόνο όταν δεν λείπει θέση', () => {
    const svcs = [{ value: 'blk:a', label: 'ΠΥΛΗ', seats: [{ k: 'a1', label: 'a1' }, { k: 'a2', label: 'a2' }] }];
    const live = liveMarks(marks, 'sven', svcs, { slots: [{ ref: 'B2', t: 'seat', k: 'a1', part: 'name' } as MapSlot], props: [], skip: [] });
    expect(live[0].open).toBe(1); expect(live[1].open).toBe(5);
    expect(markText(live[0])).toBe('ΣΒΕΝ · 1'); expect(markText({ ...live[0], open: 0 })).toBe('ΣΒΕΝ ✓');
  });
});

describe('«Τίποτα σε αυτό το σετ»', () => {
  const sp = (id: string, slots: MapSlot[]): CellMap => ({ id, kind: 'services', phase: id, name: 'Γ', sheet: 'Φ', hash: 'h1', done: true, slots, skip: [] });
  it('δείχνει το κουμπί μόνο στο κελί θέσης του άλλου σετ που το ανοιχτό σετ δεν έχει· μετά το «κρύψε» δεν ξαναδείχνεται', () => {
    const s0 = fakeState(10);
    const other = mapServices(s0, 'spen').find((x) => !mapServices(s0, 'sven').some((y) => y.value === x.value));
    expect(other).toBeTruthy();
    const slot = { ref: 'B7', t: 'seat', k: other!.seats[0].k, part: 'name' } as MapSlot;
    const state = { ...s0, settings: { ...s0.settings, svcGeneral: { file: '/x/Γ.xlsx', sheet: 'Φ' }, svcFrom: { sven: 'gen', spen: 'gen' } as Record<string, 'gen'>, cellMaps: [sp('spen', [slot])] } } as AppState;
    const model = { setMarks: marks, hash: 'h1', phase: 'sven' } as unknown as MapScreen;
    const d = { slots: [], props: [], skip: [] };
    const mine = mapServices(state, 'sven');
    expect(nothingFor(state, model, d, mine, 'B7')).toBe(other!.value);
    expect(nothingFor(state, model, d, mine, 'B8')).toBeNull();
    expect(nothingFor(state, { ...model, setMarks: undefined } as MapScreen, d, mine, 'B7')).toBeNull();
    expect(nothingFor(state, model, { ...d, slots: [{ ref: 'B7', t: 'text', text: 'x' } as MapSlot] }, mine, 'B7')).toBeNull();
    expect(nothingFor(state, model, { ...d, ops: [{ t: 'hide', r: 7, n: 1, svc: other!.value }] }, mine, 'B7')).toBeNull();
  });
});
