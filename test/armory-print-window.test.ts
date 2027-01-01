// @vitest-environment jsdom
// «Εκτύπωση…» of the weapons room: the entries, the window, what it asks main, the three ways out and the drawing.
//
// Covering for: src/renderer/features/armory-print, src/renderer/pages/weapons/model/plan/paperSvg.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { WeaponsScreen } from '../src/renderer/pages/weapons';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model/scope';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { mockWeaponPlans } from '../src/renderer/shared/api/weaponPlansMock';
import type { RouteParams } from '../src/renderer/shared/model/route';
import type { Cadre } from '../src/core/model/cadreRecord';
import { fakeState } from './fixtures';
import { labelAbove } from '../src/renderer/pages/weapons/model/plan/labelSide';
import { paperSvg } from '../src/renderer/pages/weapons/model/plan/paperSvg';
import type { WeaponPlan } from '../src/core/model/weaponPlan';
import type { WeaponPaper } from '../src/core/armory/paper';
// the lazy chunks of the screen, loaded before the tests
import '../src/renderer/features/armory-print/ui/ArmoryPrintDialog';
import '../src/renderer/pages/weapons/ui/plan/PlanMode';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });
window.matchMedia ??= ((q: string) => ({
  matches: false,
  media: q,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as unknown as typeof window.matchMedia;

let root: Root | null = null;
let host: HTMLElement;
let state: AppState;
let params: RouteParams;
let commands: Command[];

const base = (): AppState => {
  const s = fakeState(4);
  s.assets = [];
  s.weaponLog = [];
  s.guards = {};
  s.dutyLog = {};
  s.people = s.people.map((p, i) => ({
    ...p,
    active: true,
    weapon: 'W' + i,
    rack: i < 3 ? 'Α' : '',
    wpos: i < 3 ? String(i + 1) : '',
  }));
  s.cadreList = [
    {
      id: 'k',
      pid: 900,
      active: true,
      rank: 'Λοχίας',
      last: 'ΝΙΚΟΥ',
      first: 'Α',
      weapon: 'C1',
      rack: 'Α',
      wpos: '5',
    } as Cadre,
  ];
  s.weaponPlans = mockWeaponPlans(s);
  return s;
};

function Page({ scope }: { scope?: Partial<ScopeValue> }) {
  const [s, setS] = useState(state);
  const [p, setP] = useState(params);
  state = s;
  params = p;
  const store = {
    state: s,
    today: '2027-01-01',
    undoMark: () => 'mark',
    run: async (cmd: Command) => {
      commands.push(cmd);
      let n = 0;
      const next = apply(s, cmd, { today: '2027-01-01', newId: () => 'z' + ++n }).state;
      state = next;
      setS(next);
      return next;
    },
  } as unknown as StoreValue;
  const merge = (more: RouteParams) => setP((old) => ({ ...old, ...more }));
  const nav = {
    view: 'weapons',
    params: p,
    set: merge,
    go: () => {},
    guard: (go: () => void) => go(),
    openPerson: () => {},
    openCadre: () => {},
  } as unknown as Nav;
  const screen = React.createElement(
    StoreCtx.Provider,
    { value: store },
    React.createElement(NavCtx.Provider, { value: nav }, React.createElement(WeaponsScreen)),
  );
  if (!scope) return screen;
  const value = { office: null, all: null, loading: false, ...scope } as ScopeValue;
  return React.createElement(ScopeCtx.Provider, { value }, screen);
}

// the κάτοψη is a lazy chunk
const settle = async () => {
  for (let i = 0; i < 5; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
};
async function open(s: AppState, start: RouteParams = {}, scope?: Partial<ScopeValue>) {
  state = s;
  params = start;
  commands = [];
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page, { scope })));
  await settle();
}
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
});

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
const button = (label: string) => [...document.querySelectorAll('button')].find((b) => text(b) === label);
const press = async (label: string) => {
  const b = button(label);
  if (!b) throw new Error('no button ' + label);
  await act(async () => b.click());
  await settle();
};
const click = async (el: Element, init: MouseEventInit = {}) => {
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init }));
  });
  await settle();
};
const openRack = async () => click(host.querySelector('.armory__map [data-plan-item] .armory__back')!);

vi.mock('../src/renderer/shared/lib/svgPng', () => ({ svgPng: vi.fn(async () => 'UE5H') }));

const preview = vi.fn(async (_p: WeaponPaper) => ({
  css: '',
  warnings: [],
  marks: [],
  ms: 0,
  sheets: [{ name: 'Α', pages: 1, html: '<div></div>' }],
}));
const exported = vi.fn(async (_p: WeaponPaper, _how: string) => ({
  ok: true as const,
  file: 'C:\\a.xlsx',
  warnings: [],
}));
Object.assign(window, { api: { armoryPreview: preview, armoryExport: exported } });
Object.assign(globalThis, {
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
});
afterEach(() => {
  preview.mockClear();
  exported.mockClear();
});

const asked = () => preview.mock.calls[preview.mock.calls.length - 1]?.[0];
const wait = (ms = 20) => act(async () => new Promise((done) => setTimeout(done, ms)));
const ticks = () => [...document.querySelectorAll<HTMLInputElement>('.rprint__rooms input')];
const shown = async () => {
  await vi.waitFor(() => expect(document.querySelector('.rprint')).toBeTruthy());
  await vi.waitFor(() => expect(preview).toHaveBeenCalled());
};
const fromMenu = async () => {
  await click(document.querySelector('.wtools__more button, button.wtools__more')!);
  const row = [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((r) => text(r) === 'Εκτύπωση…')!;
  await click(row);
  await shown();
};
const roomId = () => state.weaponPlans![0]!.id;

describe('the entries', () => {
  it('«Περισσότερα» opens the drawing of the room shown', async () => {
    await open(base(), { wview: 'plan' });
    await fromMenu();
    expect(asked()).toEqual({
      what: 'room',
      keys: [roomId()],
      day: '2027-01-01',
      pics: [{ plan: roomId(), png: 'UE5H' }],
    });
    // one room: nothing to tick
    expect(ticks()).toHaveLength(0);
  });

  it('the button of a rack opens on that rack', async () => {
    await open(base(), { wview: 'plan' });
    await openRack();
    await press('Εκτύπωση…');
    await shown();
    expect(asked()!.what).toBe('rack');
    expect(asked()!.keys).toHaveLength(1);
    expect(asked()!.keys[0]!.startsWith(roomId() + '|')).toBe(true);
    expect(asked()!.pics).toBeUndefined();
    expect(ticks().map((t) => t.checked)).toContain(true);
  });

  it('is not there in a read-only office', async () => {
    await open(base(), { wview: 'plan' }, { office: { id: 'x', name: 'Γ' } as never });
    const rack = host.querySelector('.armory__map [data-plan-item] .armory__back');
    if (rack) await click(rack);
    expect(button('Εκτύπωση…')).toBeUndefined();
  });
});

describe('the window', () => {
  it('ticks the rooms when there are two, and closes the buttons with none', async () => {
    const s = base();
    const one = s.weaponPlans![0]!;
    s.weaponPlans = [one, { ...one, id: 'second', name: 'Κλουβί Β', items: [] }];
    await open(s, { wview: 'plan' });
    await fromMenu();
    expect(ticks().map((t) => t.checked)).toEqual([true, false]);
    await press('Όλοι');
    await wait(320);
    expect(asked()!.keys).toEqual([one.id, 'second']);
    await press('Κανένας');
    expect(button('Excel')!.hasAttribute('disabled')).toBe(true);
    await press('Οπλοβαστός');
    await wait(320);
    expect(asked()!.what).toBe('rack');
  });

  it('asks 250 ms after a change, not at once', async () => {
    await open(base(), { wview: 'plan' });
    await fromMenu();
    preview.mockClear();
    await press('Οπλοβαστός');
    expect(preview).not.toHaveBeenCalled();
    await wait(320);
    expect(preview).toHaveBeenCalledTimes(1);
  });

  it('sends the paper out as Excel, PDF or print', async () => {
    await open(base(), { wview: 'plan' });
    await fromMenu();
    for (const [label, how] of [
      ['Excel', 'xlsx'],
      ['PDF', 'pdf'],
      ['Εκτύπωση', 'print'],
    ] as const) {
      // why: the page under the window has its own «Εκτύπωση»
      const win = document.querySelector('.ui-dialog')!;
      await click([...win.querySelectorAll('button')].find((b) => text(b) === label)!);
      await wait();
      expect(exported.mock.calls[exported.mock.calls.length - 1]).toEqual([
        expect.objectContaining({ what: 'room', keys: [roomId()], pics: [{ plan: roomId(), png: 'UE5H' }] }),
        how,
      ]);
    }
  });
});

const room: WeaponPlan = {
  id: 'p',
  name: 'Οπλαποθήκη',
  w: 800,
  h: 500,
  items: [
    { id: '1', k: 'stand', x: 60, y: 0, w: 250, h: 45, rack: 'Α', per: 30 },
    { id: '2', k: 'stand2', x: 130, y: 160, w: 250, h: 90, rack: 'Γ', sides: 2, per: 30 },
    { id: '3', k: 'cage', x: 550, y: 110, w: 250, h: 270 },
    { id: '4', k: 'door', x: 500, y: 490, w: 100, h: 10, r: 180 },
    { id: '5', k: 'win', x: 150, y: 490, w: 150, h: 10, r: 180 },
    { id: '6', k: 'bench', x: 130, y: 350, w: 250, h: 70 },
    { id: '7', k: 'part', x: 400, y: 0, w: 10, h: 100, r: 90 },
  ],
};

describe('the drawing', () => {
  const svg = paperSvg(room, { w: 500, h: 350 });
  it('has one white box for each place, in two rows for a double rack', () => {
    const boxes = [...svg.matchAll(/<rect x="[\d.]+" y="([\d.]+)"[^>]*fill="#fff"[^>]*rx="1"\/>/g)];
    expect(boxes).toHaveLength(90);
    expect(new Set(boxes.slice(30).map((m) => m[1])).size).toBe(2);
    expect(svg).toContain('>Α<tspan font-size="8.5" dx="4">1–30</tspan>');
    expect(svg).toContain('>Γ<tspan font-size="8.5" dx="4">1–60</tspan>');
  });
  it('dashes the cage and names what it draws', () => {
    expect(svg).toContain('stroke-dasharray="6 3"');
    expect(svg).toContain('ΚΛΟΥΒΙ');
    expect(svg).toContain('ΠΑΓΚΟΣ');
  });
  it('puts the letter of a low rack above it when the line of the cage would cross it', () => {
    const cage = room.items[2]!;
    const low = { id: '8', k: 'box', x: 570, y: 320, w: 65, h: 42, rack: 'Κ', per: 1 };
    const plan = { ...room, items: [cage, low] };
    expect(labelAbove(plan, low, 30)).toBe(true);
    expect(labelAbove(plan, { ...low, y: 200 }, 30)).toBe(false);
    expect(labelAbove(plan, { ...low, y: 440 }, 30)).toBe(true);
  });
  it('writes no letter under 7 pt, also in a small box', () => {
    for (const s of [svg, paperSvg(room, { w: 200, h: 130 })]) {
      const sizes = [...s.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
      expect(sizes.length).toBeGreaterThan(0);
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(7);
    }
  });
});
