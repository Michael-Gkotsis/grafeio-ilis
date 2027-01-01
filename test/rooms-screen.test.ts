// @vitest-environment jsdom
// The screen «Θάλαμοι»: overview, one room, drawing, ready layouts, copy, delete, leaving, read only.
//
// Covering for: src/renderer/pages/rooms/.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { noProblem } from '../src/core/rooms/numbers';
import { RoomsScreen } from '../src/renderer/pages/rooms';
import { pendingNow } from '../src/renderer/shared/lib/pending';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model/scope';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { mockRoomPlans } from '../src/renderer/shared/api/roomPlansMock';
import type { RouteParams } from '../src/renderer/shared/model/route';
import { keyWorks, shownCommand } from '../src/renderer/app/paletteShown';
import { fnShown, setupHide } from '../src/renderer/shared/lib/functions';
import { fakeState } from './fixtures';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });

let root: Root | null = null;
let host: HTMLElement;
let state: AppState;
let params: RouteParams;
let commands: Command[];

const base = (rooms = 5): AppState => {
  const s = fakeState(6);
  s.settings = { ...s.settings, rooms: { ...s.settings.rooms!, n: rooms } };
  s.people = s.people.map((p) => ({ ...p, active: true, room: 1 }));
  s.roomPlans = mockRoomPlans(s);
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
  const nav = { view: 'rooms', params: p, set: merge, go: () => {}, guard: (go: () => void) => go() } as unknown as Nav;
  const screen = React.createElement(
    StoreCtx.Provider,
    { value: store },
    React.createElement(NavCtx.Provider, { value: nav }, React.createElement(RoomsScreen)),
  );
  if (!scope) return screen;
  const value = { office: null, all: null, loading: false, ...scope } as ScopeValue;
  return React.createElement(ScopeCtx.Provider, { value }, screen);
}

function open(s: AppState, start: RouteParams = {}, scope?: Partial<ScopeValue>) {
  state = s;
  params = start;
  commands = [];
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page, { scope })));
}
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
});

const buttons = (text: string) =>
  [...document.querySelectorAll('button')].filter((b) => b.textContent?.replace('▾', '').trim() === text);
const press = async (text: string) => {
  const b = buttons(text)[0];
  if (!b) throw new Error('no button ' + text);
  await act(async () => b.click());
};
const pieces = () => [...host.querySelectorAll<SVGGElement>('.planed__canvas [data-plan-item]')];
const field = (label: string) =>
  [...host.querySelectorAll('.planed__field')].find((f) => f.querySelector('.field__label')?.textContent === label)!;
const type = async (label: string, value: string) => {
  const input = field(label).querySelector('input')!;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    input.focus();
    set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => input.blur());
};
const pick = async (id: string) => {
  const g = host.querySelector(`.planed__canvas [data-plan-item="${id}"]`)!;
  await act(async () => {
    g.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
  });
};
const firstBed = () => state.roomPlans![0].items.find((i) => i.k === 'bed2')!;

describe('the overview', () => {
  it('shows a card for every room and copies a drawing to a room with none', async () => {
    open(base(5));
    expect(host.querySelectorAll('.roomcard')).toHaveLength(5);
    expect(host.querySelectorAll('.roomcard--empty')).toHaveLength(2);
    await press('Όπως ο…');
    await press('Θάλαμος 2');
    expect(commands).toEqual([{ t: 'copyRoomPlan', id: 'room2', rooms: [4] }]);
    expect(host.querySelectorAll('.roomcard--empty')).toHaveLength(1);
  });

  it('says that a unit with no rooms has none', () => {
    const s = base(0);
    s.roomPlans = [];
    open(s);
    expect(host.textContent).toContain('Η μονάδα δεν έχει θαλάμους.');
  });

  it('is read only in the view of another office', () => {
    open(base(5), {}, { office: { id: 'x' } as never });
    expect(buttons('Σχεδίασέ τον')).toHaveLength(0);
    expect(buttons('Όπως ο…')).toHaveLength(0);
  });
});

describe('one room', () => {
  it('shows the piece that is pressed', async () => {
    open(base(), { rmId: 1 });
    const bed = firstBed();
    await act(async () => {
      host.querySelector(`[data-plan-item="${bed.id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      host
        .querySelector(`[data-plan-item="${bed.id}"]`)!
        .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    });
    expect(host.querySelector('.rooms__side-title')?.textContent).toBe('Κουκέτα 1');
    expect(host.querySelector('.rooms__side-sub')?.textContent).toBe('2 κρεβάτια: 1Α, 1Κ');
  });

  it('asks before it deletes, and says who loses a bed', async () => {
    const s = base();
    const bed = s.roomPlans![0].items.find((i) => i.k === 'bed2')!;
    bed.slots = [{ who: [`p:${s.people[0].id}`] }, {}];
    open(s, { rmId: 1 });
    await act(async () => host.querySelector<HTMLButtonElement>('.more button')!.click());
    await press('Σβήσε την κάτοψη…');
    expect(document.body.textContent).toContain('1 άτομο χάνει το κρεβάτι του.');
    expect(commands).toEqual([]);
    await press('Σβήσε την κάτοψη');
    expect(commands).toEqual([{ t: 'deleteRoomPlan', id: 'room1' }]);
    expect(params.rmId).toBeUndefined();
  });

  it('opens no drawing mode in the view of another office', () => {
    open(base(), { rmId: 1, rmDraw: '1' }, { office: { id: 'x' } as never });
    expect(host.querySelector('.planed')).toBeNull();
    expect(buttons('Σχεδίαση')).toHaveLength(0);
  });
});

describe('the drawing mode', () => {
  it('closes «Αποθήκευση» with the reason while two beds have the same number', async () => {
    open(base(), { rmId: 1, rmDraw: '1' });
    await pick(firstBed().id);
    await type('Αριθμός', '2');
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      noProblem({
        ...state.roomPlans![0],
        items: [
          { ...firstBed(), no: '2' },
          { ...firstBed(), id: 'q', no: '2' },
        ],
      }),
    );
    expect(buttons('Αποθήκευση')[0].disabled).toBe(true);
    expect(host.querySelectorAll('.rp__bad')).toHaveLength(2);
    expect(commands).toEqual([]);
  });

  it('saves the changes with one command and goes back to the room', async () => {
    open(base(), { rmId: 1, rmDraw: '1' });
    expect(buttons('Αποθήκευση')[0].disabled).toBe(true);
    await pick(firstBed().id);
    await type('Αριθμός', '40');
    await press('Αποθήκευση');
    expect(commands.map((c) => c.t)).toEqual(['saveRoomPlan']);
    expect(firstBed().no).toBe('40');
    expect(params.rmDraw).toBeUndefined();
    expect(params.rmId).toBe(1);
  });

  it('asks before «Άκυρο» loses the changes, through the pending list', async () => {
    open(base(), { rmId: 1, rmDraw: '1' });
    expect(pendingNow()).toHaveLength(0);
    await pick(firstBed().id);
    await type('Αριθμός', '40');
    expect(pendingNow().map((p) => p.label)).toEqual(['Κάτοψη']);
  });

  it('starts a new room with the ready layouts and stores nothing before «Αποθήκευση»', async () => {
    open(base(), { rmId: 4, rmDraw: '1' });
    expect(document.body.textContent).toContain('Έτοιμη διάταξη');
    expect(document.querySelectorAll('.rooms__layout')).toHaveLength(6);
    await press("Βάλ' την");
    expect(pieces().length).toBeGreaterThan(3);
    expect(commands).toEqual([]);
    await press('Αποθήκευση');
    expect(commands.map((c) => c.t)).toEqual(['saveRoomPlan']);
    expect(state.roomPlans!.some((p) => p.room === 4)).toBe(true);
  });

  it('copies to other rooms with one command', async () => {
    open(base(), { rmId: 1, rmDraw: '1' });
    await act(async () => host.querySelector<HTMLButtonElement>('.more button')!.click());
    await press('Αντιγραφή σε άλλους…');
    await press('Όλοι όσοι δεν έχουν');
    await press('Αντιγραφή');
    expect(commands).toEqual([{ t: 'copyRoomPlan', id: 'room1', rooms: [4, 5] }]);
  });
});

describe('«Θάλαμοι» and «Λειτουργίες»', () => {
  it('has no command when the screen is closed, and stays for the στελέχη alone', () => {
    const cmd = { t: 'Θάλαμοι', view: 'rooms' as const };
    expect(shownCommand({}, cmd)).toEqual(cmd);
    expect(shownCommand({ hide: ['@2', 'rooms'] }, cmd)).toBeNull();
    expect(shownCommand({ hide: setupHide('cadre') }, cmd)).toEqual(cmd);
    expect(fnShown({ hide: ['@2', 'rooms'] }, 'rooms')).toBe(false);
    expect(keyWorks({}, 'declare')).toBe(true);
  });
});
