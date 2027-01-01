// @vitest-environment jsdom
// biome-ignore-all format: dense test code, same style as the other cell-map tests
// Stage 3c on the screen «Χάρτης…»: own fields in «what of him» and in the composer. Without own fields nothing changes. Fake names only.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { mapServices } from '../src/core/excel-in/cellMapEdit';
import { SelPanel } from '../src/renderer/features/cell-map/ui/SelPanel';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';

const g = globalThis as unknown as Record<string, unknown>;
g.IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-16';
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as Record<string, unknown>).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

const s0 = fakeState(40);
const person = { ...s0.people[0], rank: 'ΣΤΡ', origin: '', spec: 'ΠΖ', last: 'ΑΛΦΑ', first: 'ΑΝΤΩΝΙΟΣ' };
const duty = { id: 'ayd', name: 'ΑΥΔΜ', short: 'Α', perDay: 1, h24: true, hkCol: '' };
const s = { ...s0, people: [person, ...s0.people.slice(1)], guards: { [D]: { th1: person.id } }, settings: { ...s0.settings, cadreDuty: { groups: [{ id: 'g1', name: 'Αξιωματικοί', services: [duty] }], limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } }, rest: 1, carry: true, fairHol: true } } };
const svcs = mapServices(s, 'sven');
async function open(slots: MapSlot[], sel: string[], props: MapSlot[] = [], texts: Record<string, string> = {}) {
  const applied: { add: MapSlot[]; drop?: string[] }[] = [];
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  const p = { model: { texts, fx: [], kind: 'services', phase: 'sven' }, svcs, d: { slots, props, skip: [] }, sel, date: D, apply: (add: MapSlot[], drop?: string[]) => applied.push({ add, drop }), accept() {}, reject() {} };
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: { state: s, today: D } as never }, React.createElement(SelPanel, p as never)))); });
  return applied;
}
const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };

const fields = [{ id: 'fa', desk: 'main', name: 'Άδεια οδήγησης', kind: 'text', who: 'pc', vals: { ['p:' + person.id]: 'Γάμμα' } }];
const options = async () => {
  await act(async () => { (document.getElementById('cm-part') as HTMLElement).click(); });
  return document.querySelector('.ui-dd__pop')!.textContent!;
};

describe('own fields on the screen of the map', () => {
  it('without own fields the select has no group of them', async () => {
    await open([], ['D5']);
    expect(await options()).not.toContain('Δικά μου πεδία');
  });
  it('the select has the group «Δικά μου πεδία»; the field goes in as a combination of one part, with its real value', async () => {
    Object.assign(s, { ownFields: fields });
    const applied = await open([], ['D5']);
    const text = await options();
    expect(text).toContain('Δικά μου πεδία'); expect(text).toContain('Άδεια οδήγησης');
    const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((o) => o.textContent === 'Άδεια οδήγησης')!;
    await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); });
    expect(document.body.textContent).toContain('ΓΑΜΜΑ');
    await act(async () => { (document.querySelector('.cmap__put button') as HTMLButtonElement).click(); });
    expect(applied.at(-1)!.add[0]).toMatchObject({ t: 'seat', part: 'own', parts: ['of:fa'] });
    Object.assign(s, { ownFields: undefined });
  });
});
