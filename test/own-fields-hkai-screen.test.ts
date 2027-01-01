// @vitest-environment jsdom
// The picker of a value of an own field (stage 4c): «Μια τιμή της εφαρμογής» in «Στήσιμο › Στήλες» and in «Νέα ΗΚΑΙ».
// Made-up people only.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { HkValSrc } from '../src/core/model/lists';
import { draftOf, draftWhy, proposedHead, saveCmd, valReady } from '../src/renderer/pages/hkai/model/colsDraft';
import { ValuePick } from '../src/renderer/pages/hkai/ui/setup/ColsValue';
import { StoreCtx } from '../src/renderer/shared/model';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { run, world } from './support/of-s3a-world';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let seen: HkValSrc;
beforeAll(() => {
  Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = '';
});

const { s, keys } = world();
const one = keys.one.slice(3);

function Host({ start }: { start: HkValSrc }) {
  const [val, setVal] = useState(start);
  seen = val;
  return React.createElement(ValuePick, { val, onChange: setVal });
}
async function show(state: AppState, start: HkValSrc = { k: 'outs' }) {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  const store = { state, today: '2026-12-16' } as never;
  await act(async () =>
    root!.render(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(Host, { start }))),
  );
}
const open = async (label: string) => {
  const b = document.querySelector<HTMLElement>('[aria-label="' + label + '"]')!;
  await act(async () => b.click());
};
const options = () => [...document.querySelectorAll('[role="option"]')].map((x) => x.textContent?.trim());
const press = async (name: string) => {
  const b = [...document.querySelectorAll<HTMLElement>('[role="option"], button')].find(
    (x) => x.textContent?.trim() === name,
  );
  expect(b, name).toBeTruthy();
  await act(async () => b!.click());
};

describe('the picker', () => {
  it('has no «Δικό μου πεδίο» in an office with no field', async () => {
    await show(fakeState(6));
    await open('Τι τιμή');
    expect(options()).toContain('Υπηρεσία της μέρας');
    expect(options()).not.toContain('Δικό μου πεδίο');
  });
  it('the kind, the field, then what is asked and the choices', async () => {
    await show(s);
    await open('Τι τιμή');
    await press('Δικό μου πεδίο');
    await open('Δικό μου πεδίο');
    expect(options()).toContain('Δίπλωμα');
    await press('Δίπλωμα');
    expect(document.body.textContent).toContain('Θέλει απάντηση');
    await press('Γ');
    await press('Δ');
    expect(seen).toEqual({ k: 'own', f: one, rule: { op: 'any', v: ['Γ', 'Δ'] } });
    expect(document.body.textContent).not.toContain('Θέλει απάντηση');
  });
  it('a stored column whose field is hidden keeps its kind and says so', async () => {
    const f = s.ownFields!.find((x) => x.id === one)!;
    const gone = run(s, { t: 'saveOwnField', field: { ...f, hidden: true } });
    await show(gone, { k: 'own', f: one, rule: { op: 'any', v: ['Γ'] } });
    expect(document.body.textContent).toContain('Το πεδίο δεν υπάρχει πια');
  });
});

describe('the draft of a column in «Στήλες»', () => {
  const st = run(s, { t: 'setHkCols', cols: [], info: [{ name: 'Νέα στήλη', val: { k: 'outs' } }] });
  const key = st.settings.lists!.hkCols![0].key;
  const d = { ...draftOf(st.settings, key), what: 'val' as const };
  const val: HkValSrc = { k: 'own', f: one, rule: { op: 'any' } };
  const ready: HkValSrc = { k: 'own', f: one, rule: { op: 'any', v: ['Γ'] } };

  it('a rule with no answer is not saved', () => {
    expect(valReady(val, st)).toBe(false);
    expect(valReady(ready, st)).toBe(true);
    expect(draftWhy(st, { ...d, val })).toBe('Λείπει: η τιμή');
    expect(draftWhy(st, { ...d, val: ready })).toBe('');
    expect(saveCmd(st.settings, key, { ...d, val: ready })).toMatchObject({ info: [{ val: ready }] });
  });
  it('the heading proposed is the name of the field, only over a heading the app gave', () => {
    expect(proposedHead(st, key, d, val)).toEqual({ head: 'Δίπλωμα' });
    expect(proposedHead(st, key, { ...d, head: 'ΟΔΗΓΟΙ' }, val)).toEqual({});
    expect(proposedHead(st, key, d, { k: 'outs' })).toEqual({});
  });
});
