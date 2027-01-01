// Step 8 a: when several names match, no row looks chosen and a line says what to press; the next step says to choose.
// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// biome-ignore-all lint/suspicious/noExplicitAny: test doubles
// PR 2.6 (P-120, P-221 a, P-111 a): the people step of «Δήλωση κατάστασης» for many soldiers. Μόνο ψεύτικα ονόματα.
import { declareActions } from '../src/renderer/features/declare-status/model/actions';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PersonPicker } from '../src/renderer/entities/person';
import { StoreCtx } from '../src/renderer/store';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const texts: string[] = [];
function Harness({ s, seen }: { s: AppState; seen: number[][] }) {
  const [v, setV] = useState<number[]>([]);
  return React.createElement(StoreCtx.Provider, { value: { state: s, today: '2026-12-03' } as any }, React.createElement(PersonPicker, { multiple: true, bulk: true, value: v, onChange: (ids: number[]) => { seen.push(ids); setV(ids); }, onText: (q: string) => texts.push(q) }));
}
async function show(s: AppState) {
  const seen: number[][] = [];
  texts.length = 0;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(Harness, { s, seen })); });
  const input = host.querySelector('input') as HTMLInputElement;
  const type = async (t: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, t); input.dispatchEvent(new Event('input', { bubbles: true })); });
  const key = async (k: string) => act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  return { seen, input, type, key };
}

const chosenRows = () => document.body.querySelectorAll('[role=option][aria-selected="true"]').length;
const line = () => document.body.querySelector('.picker__many')?.textContent;

describe('Δήλωση: πολλά ονόματα ταιριάζουν', () => {
  it('καμία γραμμή δεν φαίνεται διαλεγμένη και γράφει πόσα ταιριάζουν', async () => {
    const { type } = await show(fakeState(40));
    await type('δοκιμιος');
    expect(chosenRows()).toBe(0);
    expect(line()).toBe('5 ονόματα ταιριάζουν: ↓ και Enter');
    expect(texts.at(-1)).toBe('δοκιμιος');
  });
  it('το πρώτο ↓ διαλέγει την πρώτη γραμμή και η γραμμή του κειμένου φεύγει', async () => {
    const s = fakeState(40);
    const { seen, type, key } = await show(s);
    await type('δοκιμιος');
    await key('ArrowDown');
    expect(chosenRows()).toBe(1);
    expect(line()).toBeUndefined();
    await key('Enter');
    expect(seen[0]).toEqual([s.people.filter((p) => p.last === 'ΔΟΚΙΜΙΟΣ')[0].id]);
  });
  it('ένα όνομα: η γραμμή είναι διαλεγμένη όπως πριν', async () => {
    const s = fakeState(40);
    const { type } = await show(s);
    await type(s.people[1].asm);
    expect(chosenRows()).toBe(1);
    expect(line()).toBeUndefined();
  });
});

describe('Δήλωση: «Συνέχεια» με κείμενο και κανέναν διαλεγμένο', () => {
  const press = (typed: string) => {
    const said: unknown[] = [];
    const s = { cmd: { pids: [] }, typed: { current: typed }, setErr: (e: unknown) => said.push(e) } as any;
    declareActions(s, {} as any, null, () => {}).toStatus();
    return said[0];
  };
  it('λέει «Διάλεξε όνομα από τη λίστα»', () => {
    expect(press('παπ')).toBe('Διάλεξε όνομα από τη λίστα');
  });
  it('χωρίς κείμενο λέει ό,τι έλεγε', () => {
    expect(press('  ')).toBe('Διάλεξε ποιον αφορά η δήλωση. Γράψε τα πρώτα γράμματα του επωνύμου.');
  });
});
