// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.6 (P-056 a, P-221 b, P-255 a b, P-054): the fields of «Δήλωση κατάστασης». Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { StoreCtx } from '../src/renderer/store';
import { DateRangeField } from '../src/renderer/shared/ui';
import { timeOnly } from '../src/renderer/features/declare-status/model/draft';
import { punApplyNote } from '../src/shared/punish';
import { planStatusChange } from '../src/shared/rules';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { vi.useRealTimers(); if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function range(from: string, to: string) {
  const got: string[][] = [];
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const store: any = { state: fakeState(3), today: '2026-12-03', tomorrow: '2026-12-04' };
  await act(async () => { root!.render(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(DateRangeField, { from, to, onChange: (a: string, b: string) => got.push([a, b]) }))); });
  const type = async (id: string, v: string) => act(async () => { const i = host!.querySelector(id) as HTMLInputElement; i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); });
  return { got, type, blur: async (id: string) => act(async () => { (host!.querySelector(id) as HTMLInputElement).blur(); }) };
}

describe('«Έως» ακολουθεί το «Από»', () => {
  it('ποινή 5 ημερών (03–07/12): αν το «Από» πάει 10/12 το «Έως» γίνεται 14/12, όχι 9 μέρες', async () => {
    const { got, type, blur } = await range('2026-12-03', '2026-12-07');
    await type('#dr-from', '10/12/2026');
    expect(got.at(-1)).toEqual(['2026-12-10', '2026-12-14']);
    await blur('#dr-from');
  });
  it('μια μέρα που γράφεις με το χέρι ισχύει και χωρίς Enter ή έξοδο από το πεδίο, μετά από μια μικρή παύση', async () => {
    vi.useFakeTimers();
    const { got, type } = await range('2026-12-03', '2026-12-03');
    await type('#dr-from', '10/12');
    expect(got).toEqual([]);
    await act(async () => { vi.advanceTimersByTime(900); });
    expect(got.at(-1)).toEqual(['2026-12-10', '2026-12-10']);
  });
});

describe('οι ώρες και η ποινή', () => {
  it('το «Ώρα εισαγωγής» κρατά μόνο ώρα: όνομα νοσοκομείου δεν μπαίνει', () => {
    expect(timeOnly('401 ΓΣΝΑ')).toBe('401 ');
    expect(timeOnly('ΓΣΝΑ')).toBe('');
    expect(timeOnly('14:30')).toBe('14:30');
    expect(timeOnly('14.00')).toBe('14.00');
  });
  it('ένα κείμενο για την ποινή: «ισχύει αμέσως» παντού, κανένα «όταν εγκριθεί»', () => {
    expect(punApplyNote()).toMatch(/^ισχύει αμέσως και γράφεται στην .* \(4\. Ποινές\)$/);
    const plan = planStatusChange(fakeState(4), { type: 'PUN', kind: 'Κράτηση', pids: [2], from: '2026-12-03', to: '2026-12-04' } as any, '2026-12-03');
    const line = plan.files.find((f) => /Ποινές/.test(f.desc))!;
    expect(line.desc).toContain('ισχύει αμέσως');
    expect(JSON.stringify(plan.files)).not.toContain('όταν εγκριθεί');
  });
});
