// @vitest-environment jsdom
// Δικός σου λόγος κίνησης (Michael, 2/12): δεν φαίνεται στα Ιατρικά, και μπαίνει από το Ημερολόγιο μήνα με «Κίνηση δύναμης…». Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { LEAVE_AWAY_NO_COL, MOVE_OUT, medRecord, moveStatus } from '../src/shared/ranks';
import { calMoveInit } from '../src/shared/monthCal';
import { MoveDialog } from '../src/renderer/screens/moves';
import { NavCtx, StoreCtx } from '../src/renderer/store';
import { ToastProvider } from '../src/renderer/ui';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = '2026-12-02';
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => { const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); }); });
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: T, newId: () => 'r' + ++n }).state;
const lists = (add: { name: string; col: string; }[], hide: string[] = []) => ({ moveWhys: { add, hide } });
const mk = (add = [{ name: 'ΣΧΟΛΕΙΟ', col: LEAVE_AWAY_NO_COL }], hide: string[] = []): AppState => {
  let s = fakeState(4);
  s = run(s, { t: 'setSettings', settings: { mode: 'unit', lists: lists(add, hide) }, text: 'μονάδα' });
  return s;
};

describe('δικός λόγος κίνησης: όχι στα Ιατρικά', () => {
  it('η κατάσταση της κίνησης (APS με τον λόγο) δεν είναι ιατρικό· ΕΥ, ΣΤΕΠ και Νοσοκομείο μένουν', () => {
    const s = run(mk(), { t: 'addMove', pid: 1, dir: 'out', why: 'ΣΧΟΛΕΙΟ', on: T, back: '2026-12-06' });
    const st = s.statuses.find(x => x.pid === 1)!;
    expect(st).toMatchObject({ type: 'APS', kind: 'ΣΧΟΛΕΙΟ', from: T, to: '2026-12-05' });
    expect(moveStatus(st)).toBe(true);
    expect(medRecord(st, s.settings.lists)).toBe(false);
    for (const type of ['EY', 'EA', 'STEP', 'NOS'] as const) expect(medRecord({ type }, s.settings.lists)).toBe(true);
    // ο ίδιος λόγος, αν τον γυρίσεις μετά σε «Εκτός δύναμης», πάλι δεν πάει στα Ιατρικά
    expect(medRecord(st, lists([{ name: 'ΣΧΟΛΕΙΟ', col: MOVE_OUT }]))).toBe(false);
    expect(medRecord({ type: 'LEAVE' }, s.settings.lists)).toBe(false);
  });
});

describe('Ημερολόγιο μήνα: «Κίνηση δύναμης…»', () => {
  it('οι μέρες της επιλογής: φεύγει την πρώτη, επιστρέφει τη μέρα μετά την τελευταία· ο πρώτος δικός λόγος που μένει σε δύναμη', () => {
    expect(calMoveInit(mk(), '2026-12-10', '2026-12-12')).toEqual({ on: '2026-12-10', back: '2026-12-13', why: 'ΣΧΟΛΕΙΟ' });
    expect(calMoveInit(mk(), '2026-12-10', '2026-12-10')).toEqual({ on: '2026-12-10', back: '2026-12-11', why: 'ΣΧΟΛΕΙΟ' });
    // λόγος «Εκτός δύναμης» ή κρυφός: δεν προτείνεται
    expect(calMoveInit(mk([{ name: 'ΑΛΛΗ ΜΟΝΑΔΑ', col: MOVE_OUT }]), T, T).why).toBeUndefined();
    expect(calMoveInit(mk([{ name: 'ΣΧΟΛΕΙΟ', col: LEAVE_AWAY_NO_COL }], ['ΣΧΟΛΕΙΟ']), T, T).why).toBeUndefined();
    expect(calMoveInit(mk([{ name: 'ΑΛΛΗ ΜΟΝΑΔΑ', col: MOVE_OUT }, { name: 'ΣΕΜΙΝΑΡΙΟ', col: LEAVE_AWAY_NO_COL }]), T, T).why).toBe('ΣΕΜΙΝΑΡΙΟ');
  });
  it('το παράθυρο ανοίγει με τον λόγο και τις μέρες, και η «Αποθήκευση κίνησης» γράφει την κατάσταση με τον λόγο', async () => {
    const s = mk(); const init = calMoveInit(s, '2026-12-10', '2026-12-12'); const runs: Command[] = []; let closed = false;
    const store: any = { state: s, today: T, run: async (c: Command) => { runs.push(c); return run(s, c); }, undoMark: () => ({ label: '', fn() {} }) };
    const nav: any = { view: 'people', params: {}, go() {}, set() {}, declare() {}, openPerson() {}, guard: (f: () => void) => f(), setDirty() {} };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: nav },
      React.createElement(MoveDialog, { p: s.people[0], init, onClose: () => { closed = true; } }))))); });
    const doc = document.body;
    const on = [...doc.querySelectorAll('button[aria-pressed="true"], [role="radio"][aria-checked="true"]')].map(b => b.textContent?.trim());
    expect(on).toContain('ΣΧΟΛΕΙΟ');
    expect(doc.textContent).toContain('Μένει σε δύναμη από 10/12 ως 12/12');
    const save = [...doc.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Αποθήκευση κίνησης')!;
    await act(async () => { save.click(); });
    expect(runs).toEqual([{ t: 'addMove', pid: 1, dir: 'out', why: 'ΣΧΟΛΕΙΟ', where: undefined, on: '2026-12-10', back: '2026-12-13' }]);
    expect(closed).toBe(true);
    expect(run(s, runs[0]).statuses.find(x => x.pid === 1)).toMatchObject({ type: 'APS', kind: 'ΣΧΟΛΕΙΟ', from: '2026-12-10', to: '2026-12-12' });
  });
});
