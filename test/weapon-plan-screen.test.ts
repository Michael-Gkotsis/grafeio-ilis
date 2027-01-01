// @vitest-environment jsdom
// «Κάτοψη» of Οπλισμός: the switch, a tick on a place up to the exit, search and filters, the drawing mode.
//
// Covering for: src/renderer/pages/weapons/{ui,model}/plan.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { WeaponsScreen } from '../src/renderer/pages/weapons';
import { pendingNow } from '../src/renderer/shared/lib/pending';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model/scope';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { mockWeaponPlans } from '../src/renderer/shared/api/weaponPlansMock';
import type { RouteParams } from '../src/renderer/shared/model/route';
import type { Cadre } from '../src/core/model/cadreRecord';
import { fakeState } from './fixtures';
// the lazy chunks of the screen, loaded before the tests
import '../src/renderer/pages/weapons/ui/plan/DrawView';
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

const all = (sel: string) => [...host.querySelectorAll<HTMLElement>(sel)];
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
const cell = (no: number) => all('.armory__cell').find((c) => c.textContent!.replace('Σ', '') === String(no))!;
// «Βάλε όπλο σε αυτή τη θέση…» of a free place
const place = async (no: number, weapon: string) => {
  await click(cell(no));
  await click(host.querySelector('button[aria-label="Βάλε όπλο σε αυτή τη θέση"]')!);
  const option = [...document.querySelectorAll('[role="option"]')].find((o) => text(o).startsWith(weapon))!;
  await act(async () => {
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    (option as HTMLElement).click();
  });
  await settle();
};

describe('the switch', () => {
  it('is the list with no «wview», and the drawing with it', async () => {
    await open(base());
    expect(host.querySelector('.armory')).toBeNull();
    await press('Κάτοψη');
    expect(params.wview).toBe('plan');
    expect(host.querySelector('.armory .fplan')).not.toBeNull();
    expect(text(host.querySelector('.armory__side')!)).toContain('4 όπλα σε');
    await press('Λίστα');
    expect(host.querySelector('.armory')).toBeNull();
  });

  it('offers to draw the room when there is none', async () => {
    const s = base();
    s.weaponPlans = undefined;
    await open(s, { wview: 'plan' });
    expect(host.textContent).toContain('Δεν έχει σχεδιαστεί η οπλαποθήκη.');
    expect(button('Σχεδίασε την οπλαποθήκη…')).toBeDefined();
    await press('Φτιάξε την από τους οπλοβαστούς που έχω');
    expect(params.wpdraw).toBe('start');
    expect(text(host.querySelector('h1')!)).toContain('Σχεδίαση');
    expect(commands).toEqual([]);
  });
});

describe('ticking on a rack', () => {
  it('a soldier and a στέλεχος go out together with the list’s own command', async () => {
    await open(base(), { wview: 'plan' });
    await openRack();
    expect(all('.armory__cell')).toHaveLength(5);
    await click(cell(1));
    await click(cell(5));
    expect(text(host.querySelector('.wdock')!)).toContain('2 όπλα για');
    expect(all('.armory__man')).toHaveLength(2);
    const reason = host.querySelector<HTMLElement>('.wdock__reason')!;
    await click(reason);
    expect(commands[0]).toMatchObject({ t: 'weaponOut', pids: expect.arrayContaining([1, 900]) });
    expect(cell(1).getAttribute('aria-label')).toContain('εκτός');
    // an out weapon is ticked for «Είσοδος», as in the list
    await click(cell(1));
    expect(text(host.querySelector('.wdock')!)).toContain('Είσοδος 1 όπλου…');
  });

  it('Shift ticks all between; the same again unticks', async () => {
    await open(base(), { wview: 'plan' });
    await openRack();
    await click(cell(1));
    await click(cell(3), { shiftKey: true });
    expect(all('.armory__cell.is-picked')).toHaveLength(3);
    await click(cell(2));
    expect(all('.armory__cell.is-picked')).toHaveLength(2);
  });

  it('a free place takes a weapon with no place', async () => {
    await open(base(), { wview: 'plan' });
    await openRack();
    await place(4, 'W3');
    expect(commands).toEqual([{ t: 'setWeapons', changes: [{ pid: 4, rack: 'Α', wpos: '4' }] }]);
  });

  it('a free place also takes the weapon of a στέλεχος and an unassigned one', async () => {
    const s = base();
    s.cadreList[0] = { ...s.cadreList[0]!, rack: '', wpos: '' };
    s.assets = [{ id: 'free', cat: 'pistolia', no: 'U9', type: 'Μ1911 Α1', state: 'ok' }];
    await open(s, { wview: 'plan' });
    await openRack();
    await place(4, 'C1');
    await place(5, 'U9');
    expect(commands.map((c) => c.t)).toEqual(['saveAsset', 'saveAsset']);
    expect(state.cadreList[0]).toMatchObject({ weapon: 'C1', rack: 'Α', wpos: '4' });
    expect(state.assets).toHaveLength(2);
    expect(state.assets!.find((a) => a.id === 'free')).toMatchObject({
      no: 'U9',
      type: 'Μ1911 Α1',
      rack: 'Α',
      wpos: '5',
    });
    expect(cell(4).getAttribute('aria-label')).toContain('στέλεχος');
    expect(cell(5).getAttribute('aria-label')).toContain('αχρέωτο');
  });

  it('the ticked στέλεχος is said in the list, which has no row for them', async () => {
    await open(base(), { wview: 'plan' });
    await openRack();
    await click(cell(5));
    await press('Λίστα');
    expect(button('1 στέλεχος από την κάτοψη')).toBeDefined();
  });

  it('search marks the match and fades the rest', async () => {
    await open(base(), { wview: 'plan' });
    await openRack();
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Αναζήτηση"]')!;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      set.call(input, 'W1');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await new Promise((r) => setTimeout(r, 300));
    await settle();
    expect(cell(2).classList.contains('is-dim')).toBe(false);
    expect(cell(1).classList.contains('is-dim')).toBe(true);
  });
});

describe('the drawing mode', () => {
  it('saves a new room with one command and comes back to the plan', async () => {
    const s = base();
    s.weaponPlans = undefined;
    await open(s, { wview: 'plan', wpdraw: 'start' });
    await press('Αποθήκευση');
    expect(commands.map((c) => c.t)).toEqual(['saveWeaponPlan']);
    expect(params.wpdraw).toBeUndefined();
    expect(state.weaponPlans).toHaveLength(1);
    expect(state.people.map((p) => p.wpos)).toEqual(s.people.map((p) => p.wpos));
    expect(host.querySelector('.armory .fplan')).not.toBeNull();
  });

  it('asks before an unsaved room is lost', async () => {
    const s = base();
    s.weaponPlans = undefined;
    await open(s, { wview: 'plan', wpdraw: 'start' });
    expect(pendingNow().map((p) => p.label)).toEqual(['Κάτοψη']);
  });

  it('says how many weapons lose their place before the save', async () => {
    const s = base();
    await open(s, { wview: 'plan', wpdraw: s.weaponPlans![0]!.id });
    const rackId = s.weaponPlans![0]!.items.find((i) => i.rack === 'Α')!.id;
    await act(async () => {
      host
        .querySelector(`.planed__canvas [data-plan-item="${rackId}"]`)!
        .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    });
    await press('Σβήσε');
    await press('Αποθήκευση');
    expect(document.body.textContent).toContain('4 όπλα μένουν εκτός σχεδίου');
    expect(commands).toEqual([]);
  });

  it('a view of another office has no «Λίστα | Κάτοψη» of the own page and no way to draw', async () => {
    await open(base(), {}, { office: { id: 'x' } as never });
    expect(button('Λίστα')).toBeUndefined();
    await press('Κάτοψη');
    expect(button('Σχεδίασε την οπλαποθήκη…')).toBeUndefined();
    expect(host.querySelector('[aria-label="Περισσότερα"]')).toBeNull();
    expect(host.querySelector('.wtools, .wdock')).toBeNull();
  });
});
