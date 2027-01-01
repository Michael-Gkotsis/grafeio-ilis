// @vitest-environment jsdom
// The weapons room for a higher office: «Θέσεις όπλων» of a total, and the read-only «Κάτοψη» of one office below.
//
// Covering for: src/renderer/pages/weapons/ui/{PlacesTable,plan/PlanCopy}.tsx.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { today } from '../src/core/lib/dates';
import type { Cadre } from '../src/core/model/cadreRecord';
import { emptyState, type AppState } from '../src/core/model/state';
import { mergeStates } from '../src/core/org';
import { WeaponsScreen } from '../src/renderer/pages/weapons';
import { mockWeaponPlans } from '../src/renderer/shared/api/weaponPlansMock';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import { OrgCtx, type OrgValue } from '../src/renderer/shared/model/org';
import type { RouteParams } from '../src/renderer/shared/model/route';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model/scope';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { fakePeople } from './fixtures';
// the lazy chunk of the screen, loaded before the tests
import '../src/renderer/pages/weapons/ui/plan/PlanCopy';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });
window.matchMedia ??= ((q: string) => ({
  matches: false,
  media: q,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as unknown as typeof window.matchMedia;

const DAY = today();

function office(drawn: boolean): AppState {
  const s = emptyState();
  s.people = fakePeople(4).map((p, i) => ({
    ...p,
    active: true,
    weapon: 'W' + i,
    rack: i < 3 ? 'Α' : '',
    wpos: i < 3 ? String(i + 1) : '',
  }));
  const cadre = { id: 'k', pid: 900, active: true, rank: 'Λοχίας', last: 'ΝΙΚΟΥ', first: 'Α' };
  s.cadreList = [{ ...cadre, weapon: 'C1', rack: 'Α', wpos: '5' } as Cadre];
  s.assets = [{ id: 'u', cat: 'tyfekia', type: 'G3A3', no: 'U1', state: 'repair' }];
  if (drawn) s.weaponPlans = mockWeaponPlans(s);
  return s;
}

const level = { id: 'c1', level: 'company' as const, name: '1ος Λόχος' };
const second = { id: 'c2', level: 'company' as const, name: '2ος Λόχος' };

let root: Root | null = null;
let host: HTMLElement;
let params: RouteParams;
let writes: number;

function Page({ state, scope, start }: { state: AppState; scope: Partial<ScopeValue>; start: RouteParams }) {
  const [p, setP] = useState(start);
  params = p;
  const write = () => {
    writes++;
  };
  const store = { state, today: DAY, run: write } as unknown as StoreValue;
  const nav = {
    view: 'weapons',
    params: p,
    set: (more: RouteParams) => setP((old) => ({ ...old, ...more })),
    openPerson: write,
    openCadre: write,
  } as unknown as Nav;
  const value = { office: null, all: null, loading: false, setScope: () => {}, ...scope } as unknown as ScopeValue;
  const org = { org: { self: { id: 'me', level: 'unit', name: 'Μονάδα' }, children: [level, second] } };
  const wrap = (ctx: React.Context<never>, v: unknown, child: React.ReactNode) =>
    React.createElement(ctx.Provider, { value: v as never }, child);
  const screen = React.createElement(WeaponsScreen);
  return wrap(
    OrgCtx as never,
    org as unknown as OrgValue,
    wrap(ScopeCtx as never, value, wrap(StoreCtx as never, store, wrap(NavCtx as never, nav, screen))),
  );
}

const settle = async () => {
  for (let i = 0; i < 5; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
};
async function open(state: AppState, scope: Partial<ScopeValue>, start: RouteParams = {}) {
  writes = 0;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page, { state, scope, start })));
  await settle();
}
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
});

const all = (sel: string) => [...host.querySelectorAll<HTMLElement>(sel)];
const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
const button = (label: string) => all('button').find((b) => text(b) === label);
const click = async (el: Element) => {
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await settle();
};
const cell = (no: number) => all('.armory__cell').find((c) => c.textContent!.replace('Σ', '') === String(no))!;

describe('a total', () => {
  it('has one row of places for each office, «—» with no plan', async () => {
    const offices = [
      { office: level, state: office(true) },
      { office: second, state: office(false) },
    ];
    const joined = mergeStates(offices, emptyState().settings, { today: DAY, hm: '10:00' });
    await open(joined, { all: [level, second] });
    const table = all('.officetable').find((t) => t.querySelector('h2')?.textContent === 'Θέσεις όπλων')!;
    const rows = [...table.querySelectorAll('tr')].map((r) => [...r.children].map(text));
    expect(rows[0]).toEqual(['Γραφείο', 'Χώροι', 'Θέσεις', 'Όπλα', 'Εκτός', 'Κενές', 'Χωρίς θέση']);
    const places = joined.joined!.parts[0].gear!.places!;
    const n = (x: number) => String(x);
    expect(rows[1]).toEqual(['1ος Λόχος', '1', n(places.places), '6', '1', n(places.free), '2']);
    expect(rows[2]).toEqual(['2ος Λόχος', '—', '—', '6', '1', '—', '6']);
    expect(rows[3]).toEqual(['Σύνολο', '1', n(places.places), '12', '2', n(places.free), '8']);
  });
});

describe('one office below', () => {
  it('with no plan is the page of counts as before', async () => {
    await open(office(false), { office: level }, { wview: 'plan' });
    expect(button('Κάτοψη')).toBeUndefined();
    expect(host.querySelector('.armory')).toBeNull();
    expect(host.textContent).toContain('G3A3');
  });

  it('opens its plan, and nothing on it writes, prints or opens a card', async () => {
    await open(office(true), { office: level });
    expect(host.querySelector('.armory')).toBeNull();
    await click(button('Κάτοψη')!);
    expect(params.wview).toBe('plan');
    expect(text(host.querySelector('.armory__side')!)).toContain('όπλα σε');
    await click(host.querySelector('.armory__map [data-plan-item] .armory__back')!);
    expect(button('Εκτύπωση…')).toBeUndefined();
    await click(cell(1));
    expect(cell(1).hasAttribute('aria-pressed')).toBe(false);
    const say = text(host.querySelector('.armory__say')!);
    expect(say).toContain('Α 1');
    expect(say).toContain('W0');
    expect(say).toContain(office(true).people[0]!.last);
    expect(host.querySelector('.armory__say button, .armory__say select')).toBeNull();
    await click(cell(5));
    expect(text(host.querySelector('.armory__say')!)).toContain('ΝΙΚΟΥ');
    await click(button('Όλος ο χώρος')!);
    await click(all('button').find((b) => text(b).endsWith('χωρίς θέση'))!);
    expect(host.querySelector('.armory__man')).not.toBeNull();
    expect(host.querySelector('button.armory__man')).toBeNull();
    expect(text(host.querySelector('.armory__side')!)).toContain('αχρέωτο');
    expect(writes).toBe(0);
    await click(button('Ανά τύπο')!);
    expect(host.querySelector('.armory')).toBeNull();
  });
});
