// @vitest-environment jsdom
// «Αποθήκευση σε αρχείο…» and «Άνοιξε από αρχείο…» on the tab «Στρατόπεδο».
//
// Covering for: src/renderer/widgets/camp/ui/OpenFileDialog.tsx and model/openFile.ts, with the browser fake of main.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campMock } from '../src/renderer/shared/api/campMock';
import { NavCtx, type Nav } from '../src/renderer/shared/model/nav';
import type { RouteParams } from '../src/renderer/shared/model/route';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { ToastProvider } from '../src/renderer/shared/ui';
import { countsText, importNote } from '../src/renderer/widgets/camp/model/openFile';
import { CampTab } from '../src/renderer/widgets/camp';
import { fakeState } from './fixtures';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Object.assign(window, { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });

let root: Root | null = null;
let params: RouteParams = {};
const drop = vi.fn(campMock.campDrop);
const imports = vi.fn(campMock.campImport);

function Page() {
  const [p, setP] = useState<RouteParams>({});
  params = p;
  const nav = {
    view: 'guard',
    params: p,
    set: (more: RouteParams) => setP((old) => ({ ...old, ...more })),
  } as unknown as Nav;
  const store = { state: fakeState(6), today: '2027-01-01' } as unknown as StoreValue;
  return React.createElement(
    ToastProvider,
    null,
    React.createElement(
      StoreCtx.Provider,
      { value: store },
      React.createElement(
        NavCtx.Provider,
        { value: nav },
        React.createElement(CampTab, { canPick: () => true, onPick: () => {}, onSeats: () => {} }),
      ),
    ),
  );
}

const tick = () => act(async () => new Promise((done) => setTimeout(done, 0)));
const open = async () => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page)));
  await tick();
};
const words = () => document.body.textContent ?? '';
// the open window comes first: the locked page under it has a «Άνοιξε» of its own
const button = (label: string) =>
  [...document.querySelectorAll('.ui-dialog button'), ...document.querySelectorAll('button')].find(
    (b) => b.textContent?.replace('▾', '').trim() === label,
  ) as HTMLButtonElement | undefined;
const press = async (label: string) => {
  const b = button(label);
  if (!b) throw new Error('no button ' + label);
  await act(async () => {
    b.click();
  });
  await tick();
};
const type = async (value: string) => {
  const input = document.querySelector<HTMLInputElement>('.ui-dialog .camp__code input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const readFile = async () => {
  await press('Διάλεξε αρχείο…');
  expect(words()).toContain('stratopedo-01-01-2027.gls');
  await type('123456');
  await press('Άνοιξε');
};

beforeEach(async () => {
  await campMock.campForget();
  drop.mockClear();
  imports.mockClear();
  Object.assign(window, { api: { ...campMock, campDrop: drop, campImport: imports } });
});
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
});

describe('the words of the window', () => {
  it('says the counts and what happens with the code', () => {
    expect(countsText(2, 9)).toBe('2 σχέδια, 9 θέσεις υπηρεσιών');
    expect(countsText(1, 1)).toBe('1 σχέδιο, 1 θέση υπηρεσίας');
    expect(importNote('open')).toBe('');
    expect(importNote('none')).toBe('Ο κωδικός του αρχείου γίνεται ο κωδικός σου.');
    expect(importNote('locked')).toContain('Το κλειδωμένο σχέδιο μένει σε ξεχωριστό αρχείο.');
  });
});

describe('«Άνοιξε από αρχείο…»', () => {
  it('with no drawing: a wrong code says so, then the file comes in', async () => {
    await open();
    await press('Άνοιξε από αρχείο…');
    await press('Διάλεξε αρχείο…');
    await type('lathos-kwdikos');
    await press('Άνοιξε');
    expect(words()).toContain('Λάθος κωδικός.');
    await type('123456');
    await press('Άνοιξε');
    expect(words()).toContain('Θέλουν απάντηση');
    expect(words()).toContain('Χωρίς υπηρεσία');
    expect(words()).toContain('Ο κωδικός του αρχείου γίνεται ο κωδικός σου.');
    expect(document.body.innerHTML).not.toContain('123456');
    await press('Άνοιξέ το εδώ');
    expect(imports).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.ui-dialog')).toBeNull();
    expect(button('Σχεδίαση')).toBeTruthy();
    expect(params.campPlan).toBeTruthy();
  });

  it('«Άκυρο» forgets the file', async () => {
    await open();
    await press('Άνοιξε από αρχείο…');
    await readFile();
    drop.mockClear();
    await press('Άκυρο');
    expect(drop).toHaveBeenCalled();
    expect(imports).not.toHaveBeenCalled();
    expect(await campMock.campState()).toEqual({ ok: true, state: 'none' });
  });

  it('on the locked page it says that the old drawing stays apart', async () => {
    await campMock.campCreate('654321');
    await campMock.campLock();
    await open();
    await press('Άνοιξε από αρχείο…');
    await readFile();
    expect(words()).toContain('Το κλειδωμένο σχέδιο μένει σε ξεχωριστό αρχείο.');
  });

  it('in the menu of an open drawing: saves to a file with one toast, and adds the sketches of a file', async () => {
    await campMock.campCreate('654321');
    await campMock.campSave([{ id: 'p1', name: 'Δικό μου', w: 1000, h: 800, items: [] }]);
    await open();
    await press('Περισσότερα');
    await press('Αποθήκευση σε αρχείο…');
    expect(words()).toContain('Το σχέδιο αποθηκεύτηκε σε αρχείο. Ανοίγει με τον κωδικό του.');
    await press('Περισσότερα');
    await press('Άνοιξε από αρχείο…');
    await readFile();
    await press('Πρόσθεσέ τα στα δικά μου');
    const now = await campMock.campState();
    expect(now.ok && now.plans).toHaveLength(2);
    expect(params.campPlan).toBe(now.ok ? now.plans![1]!.id : '');
  });
});
