// @vitest-environment jsdom
// The tab «Στρατόπεδο»: shown or closed, the four states of the locked file, the code windows, drawing and saving.
//
// Covering for: src/renderer/widgets/camp/ with the browser fake of main (shared/api/campMock.ts).
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campChoices, type CampChoice } from '../src/core/camp/links';
import type { AppState } from '../src/shared/domain';
import { guardTabs } from '../src/renderer/pages/guard/model/guardView';
import { campMock } from '../src/renderer/shared/api/campMock';
import { campSample } from '../src/renderer/shared/api/campSample';
import { closeLeaveAsk, discardAll, pendingNow } from '../src/renderer/shared/lib/pending';
import { pickTab } from '../src/renderer/shared/lib/shown';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import type { RouteParams } from '../src/renderer/shared/model/route';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { CampDraw, CampTab } from '../src/renderer/widgets/camp';
import * as day from '../src/renderer/widgets/camp/ui/CampDay';
import { fakeState } from './fixtures';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });

// jsdom has no ResizeObserver (the hours strip watches its width)
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// nor matchMedia (a narrow window moves two buttons of the head row into the menu): here the window is wide
Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });

let root: Root | null = null;
let params: RouteParams = {};
let state: AppState;
const save = vi.fn(campMock.campSave);

function Page() {
  const [p, setP] = useState(params);
  params = p;
  const nav = {
    view: 'guard',
    params: p,
    set: (more: RouteParams) => setP((old) => ({ ...old, ...more })),
  } as unknown as Nav;
  const store = { state, today: '2027-01-01' } as unknown as StoreValue;
  const body = p.campDraw
    ? React.createElement(CampDraw)
    : React.createElement(CampTab, { canPick: () => true, onPick: () => {}, onSeats: () => {} });
  return React.createElement(
    StoreCtx.Provider,
    { value: store },
    React.createElement(NavCtx.Provider, { value: nav }, body),
  );
}

const tick = () => act(async () => new Promise((done) => setTimeout(done, 0)));
const open = async (start: RouteParams = {}) => {
  params = start;
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page)));
  await tick();
};
const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.replace('▾', '').trim() === label);
const press = async (label: string) => {
  const b = button(label);
  if (!b) throw new Error('no button ' + label);
  await act(async () => {
    b.click();
  });
  await tick();
};
const type = async (label: string, value: string) => {
  const field = [...document.querySelectorAll('label')].find(
    (l) => l.querySelector('.field__label')?.textContent === label,
  );
  const input = field!.querySelector('input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const words = () => document.body.textContent ?? '';

/** A drawing with the code 123456, left locked. */
const locked = async (plans = campSample()) => {
  await campMock.campCreate('123456');
  await campMock.campSave(plans);
  await campMock.campLock();
};

beforeEach(async () => {
  await campMock.campForget();
  state = fakeState(6);
  save.mockClear();
  Object.assign(window, { api: { ...campMock, campSave: save } });
});
afterEach(() => {
  discardAll();
  closeLeaveAsk();
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
  vi.restoreAllMocks();
});

describe('the tab in Υπηρεσίες', () => {
  it('is the last one, not on a narrow screen, and «Λειτουργίες» can close it', () => {
    expect(guardTabs(0, 0, false).at(-1)).toEqual({ value: 'camp', label: 'Στρατόπεδο' });
    expect(guardTabs(0, 0, true).map((t) => t.value)).not.toContain('camp');
    expect(pickTab({}, 'guard', 'camp')).toBe('camp');
    expect(pickTab({ hide: ['@2', 'guard.camp'] }, 'guard', 'camp')).not.toBe('camp');
  });
});

describe('the states of the drawing', () => {
  it('with no file: the first window asks the code twice, then the drawing opens', async () => {
    await open();
    expect(words()).toContain('Το στρατόπεδο δεν έχει σχέδιο ακόμα.');
    await press('Σχεδίασέ το…');
    await type('Κωδικός', 'kwdikos1');
    await type('Ξανά ο κωδικός', 'kwdikos2');
    expect(words()).toContain('Οι δύο κωδικοί δεν είναι ίδιοι.');
    expect(
      button('Ξεκίνα το σχέδιο')!.getAttribute('aria-disabled') ?? button('Ξεκίνα το σχέδιο')!.disabled,
    ).toBeTruthy();
    await type('Ξανά ο κωδικός', 'kwdikos1');
    await press('Ξεκίνα το σχέδιο');
    expect(params.campDraw).toBe('new');
    expect(words()).toContain('Σχεδίαση:');
    expect(document.body.innerHTML).not.toContain('kwdikos');
    expect(JSON.stringify(params)).not.toContain('kwdikos');
  });

  it('locked: a wrong code says so, the right one opens and leaves no code behind', async () => {
    await locked();
    await open();
    await type('Κωδικός', 'lathos1');
    await press('Άνοιξε');
    expect(words()).toContain('Λάθος κωδικός.');
    await type('Κωδικός', '123456');
    await press('Άνοιξε');
    expect(button('Σχεδίαση')).toBeTruthy();
    expect(document.body.innerHTML).not.toContain('123456');
  });

  it('a forgotten code starts over', async () => {
    await locked();
    await open();
    await press('Ξέχασα τον κωδικό…');
    await press('Ξεκίνα από την αρχή');
    expect(words()).toContain('Το στρατόπεδο δεν έχει σχέδιο ακόμα.');
  });

  it('open with no plan: the button goes straight to the drawing', async () => {
    await campMock.campCreate('123456');
    await open();
    await press('Σχεδίασέ το…');
    expect(params.campDraw).toBe('new');
  });
});

describe('the drawing mode', () => {
  it('saves the new plan once and goes back to it', async () => {
    await campMock.campCreate('123456');
    await open({ campDraw: 'new' });
    await press('Αποθήκευση');
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]![0].map((p) => p.name)).toEqual(['Στρατόπεδο']);
    expect(params.campDraw).toBeUndefined();
    expect(params.campPlan).toBe(save.mock.calls[0]![0][0]!.id);
  });

  it('asks before a change is lost', async () => {
    await locked();
    await campMock.campOpen('123456');
    await open({ campDraw: campSample()[0]!.id });
    await press('Άκυρο');
    expect(params.campDraw).toBeUndefined();
    act(() => root!.unmount());
    await open({ campDraw: campSample()[0]!.id });
    const name = document.querySelector<HTMLInputElement>('input[aria-label="Όνομα σχεδίου"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Νέο όνομα');
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(pendingNow()).toHaveLength(1);
    await press('Άκυρο');
    expect(params.campDraw).toBeDefined();
    expect(save).not.toHaveBeenCalled();
  });

  it("«Βάλ' το» of the day view opens it with a new place for the service", async () => {
    await locked();
    await campMock.campOpen('123456');
    let place: ((c: CampChoice) => void) | undefined;
    vi.spyOn(day, 'CampDay').mockImplementation((p) => {
      place = p.onPlace;
      return React.createElement(React.Fragment);
    });
    await open();
    const choice = campChoices(state.settings).find((c) => c.t === 'svc')!;
    const before = campSample()[0]!.items.length;
    await act(async () => place!(choice));
    await tick();
    expect(params.campDraw).toBe(campSample()[0]!.id);
    expect(params.campPlace).toBeUndefined();
    await press('Αποθήκευση');
    const items = save.mock.calls[0]![0][0]!.items;
    expect(items).toHaveLength(before + 1);
    expect(items.at(-1)!.links).toEqual([{ t: 'svc', id: choice.id, name: choice.name }]);
  });
});
