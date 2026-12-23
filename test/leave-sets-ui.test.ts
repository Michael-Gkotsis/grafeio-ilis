// @vitest-environment jsdom
// The screens of the leave rules of the ΕΠΟΠ and the ΟΒΑ (ΦΕΚ proposal 5): the switch over the table, «Κανόνες αδειών» in the
// window of the card, the block «Θητεία και απόλυση» and the ticks of «Απόλυση ΕΣΣΟ». Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LeaveRules } from '../src/renderer/features/list-edit/ui/LeaveRules';
import { DischargeDialog } from '../src/renderer/features/unit-moves/ui/DischargeDialog';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model';
import { DischargeBlock } from '../src/renderer/widgets/person-sheet/ui/DischargeBlock';
import { LeaveBlock } from '../src/renderer/widgets/person-sheet/ui/LeaveBlock';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-05-20';
let root: Root | null = null;
let host: HTMLElement | null = null;
let state: AppState;
let sent: Command[] = [];

beforeAll(() => {
  Object.assign(window, {
    matchMedia: (media: string) => ({
      matches: false,
      media,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }),
  });
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = null;
  host = null;
  sent = [];
});

const world = (): AppState => {
  const s = fakeState(6);
  s.people = s.people.map((p) =>
    p.id === 1
      ? { ...p, origin: 'ΕΠΟΠ', rank: 'ΔΝΕΑΣ', essos: '2026 Α΄', active: true }
      : { ...p, essos: '2026 Α΄', active: true },
  );
  return s;
};
const draw = (el: React.ReactElement) => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const run = async (c: Command) => {
    sent.push(c);
    state = apply(state, c, { today: TODAY, newId: () => 'x' }).state;
    return state;
  };
  const store = { state, today: TODAY, run } as unknown as StoreValue;
  act(() => root!.render(React.createElement(StoreCtx.Provider, { value: store }, el)));
};
const button = (text: string) => {
  const b = [...document.querySelectorAll('button')].filter((x) => x.textContent?.trim() === text);
  if (!b.length) throw new Error('no button ' + text);
  return b[b.length - 1];
};
const press = async (text: string) => act(async () => button(text).click());

describe('the table «Κανόνες αδειών στρατιωτών»', () => {
  it('opens on the conscripts; ΕΠΟΠ shows his rules with no common limit', async () => {
    state = world();
    draw(React.createElement(LeaveRules));
    expect(host!.textContent).toContain('3 μέρες ανά 2 μήνες');
    expect(host!.textContent).toContain('Κοινό όριο');
    await press('ΕΠΟΠ');
    expect(host!.textContent).toContain('30 μέρες τον χρόνο');
    expect(host!.textContent).not.toContain('Κοινό όριο');
    await press('ΟΒΑ');
    expect(host!.textContent).toContain('30 μέρες τον χρόνο');
  });
  it('the window of an ΕΠΟΠ rule saves apart from the conscripts', async () => {
    state = world();
    draw(React.createElement(LeaveRules));
    await press('ΕΠΟΠ');
    await act(async () => (host!.querySelector('.lrules__td button') as HTMLButtonElement).click());
    expect(document.body.textContent).toContain('Πότε τις κερδίζει');
    expect(document.body.textContent).not.toContain('Μετρά στο κοινό όριο');
    const box = document.querySelector('#lr-days') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, '25');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press('Αποθήκευση');
    expect(sent).toHaveLength(1);
    expect(state.settings.leaveRules).toBeUndefined();
    expect(Object.values(state.settings.leaveSets!.pro!)[0].earn).toEqual({ k: 'year', days: 25, grow: 'first' });
  });
});

describe('the card of an ΕΠΟΠ', () => {
  it('says whose rules he follows and has no discharge with an ΕΣΣΟ', async () => {
    state = world();
    const p = state.people.find((x) => x.id === 1)!;
    draw(
      React.createElement(
        'div',
        null,
        React.createElement(LeaveBlock, { p }),
        React.createElement(DischargeBlock, { p }),
      ),
    );
    expect(host!.textContent).toContain('Κανόνες αδειώνΕΠΟΠ');
    expect(host!.textContent).toContain('ΕΠΟΠ: δεν απολύεται με ΕΣΣΟ');
    expect(host!.textContent).not.toContain('Απόλυση περίπου');
    await press('Άλλαξε');
    expect(document.body.textContent).toContain('Κατάταξη ως ΕΠΟΠ');
    expect(document.querySelector('#sv-serve')).toBeNull();
  });
});

describe('«Απόλυση ΕΣΣΟ»', () => {
  it('starts with the ΕΠΟΠ unticked', () => {
    state = world();
    draw(React.createElement(DischargeDialog, { esso: '2026 Α΄', onClose: () => {} }));
    const ticks = [...document.querySelectorAll<HTMLInputElement>('.hist input[type=checkbox]')];
    expect(ticks).toHaveLength(state.people.length);
    expect(ticks.filter((x) => !x.checked)).toHaveLength(1);
  });
});
