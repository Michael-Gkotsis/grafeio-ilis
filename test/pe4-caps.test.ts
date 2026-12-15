// @vitest-environment jsdom
// PE.4 «Γράφε μόνο κεφαλαία»: the pure rule, the saved setting and the soldier form with the switch on and off.
// Purpose: pins capitals without accents, small ordinal endings, default off, the field surviving `setSettings`, and that only
//   name-like fields of the soldier form change (notes stay as typed).
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { apply } from '../src/shared/commands';
import { capsOn, capsText } from '../src/renderer/shared/lib/capsInput';
import { StoreCtx } from '../src/renderer/shared/model';
import { PersonFields } from '../src/renderer/features/person-edit/ui/PersonFields';
import { fakeState } from './fixtures';

(globalThis as unknown as Record<string, boolean>).IS_REACT_ACT_ENVIRONMENT = true;

describe('PE.4 pure rule', () => {
  it('capitals without accents; an ordinal keeps its small ending; non-letters stay', () => {
    expect(capsText(true, 'παπαδόπουλος')).toBe('ΠΑΠΑΔΟΠΟΥΛΟΣ');
    expect(capsText(true, 'Γιώργος-Νίκος 12/3')).toBe('ΓΙΩΡΓΟΣ-ΝΙΚΟΣ 12/3');
    expect(capsText(true, 'θαλαμάρχης 2ης διμοιρίας')).toBe('ΘΑΛΑΜΑΡΧΗΣ 2ης ΔΙΜΟΙΡΙΑΣ');
    expect(capsText(true, 'Θ1α')).toBe('Θ1Α');
  });
  it('off = exactly as typed', () => expect(capsText(false, 'παπαδόπουλος 2ης')).toBe('παπαδόπουλος 2ης'));
  it('default is off; only true switches it on', () => {
    expect(capsOn({})).toBe(false);
    expect(capsOn(undefined)).toBe(false);
    expect(capsOn({ capsOnly: 'yes' })).toBe(false);
    expect(capsOn({ capsOnly: true })).toBe(true);
  });
});

describe('PE.4 setting', () => {
  it('setSettings keeps the field and the old settings', () => {
    const s0 = fakeState(3);
    const r = apply(
      s0,
      { t: 'setSettings', settings: { capsOnly: true }, text: 'x' },
      { today: '2026-12-15', newId: () => 'u1' },
    );
    expect(r.state.settings.capsOnly).toBe(true);
    expect(r.state.settings.dutyStart).toBe(s0.settings.dutyStart);
  });
});

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (globalThis as unknown as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

/** Mounts `PersonFields` with a store that holds the setting; `get()` is the soldier the form built. */
async function mount(capsOnly: boolean) {
  const base = fakeState(3);
  const state = { ...base, settings: { ...base.settings, ...(capsOnly ? { capsOnly: true } : {}) } };
  const store = { state, today: '2026-12-15', run: async () => true } as never;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  let x = { ...state.people[0], last: '', first: '', notes: '' };
  const draw = (): void => {
    const setX = (n: typeof x) => {
      x = n;
      draw();
    };
    root?.render(
      React.createElement(StoreCtx.Provider, { value: store }, React.createElement(PersonFields, { x, setX, id: 'p' })),
    );
  };
  await act(async () => draw());
  return { el: host, get: () => x as unknown as Record<string, string> };
}

/** Types into an input the way React sees it. */
async function type(input: HTMLInputElement, text: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  await act(async () => {
    set?.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('PE.4 soldier form', () => {
  it('on: the surname turns to capitals, the badge shows, the notes stay as typed', async () => {
    const m = await mount(true);
    await type(m.el.querySelector('#p-last') as HTMLInputElement, 'παπαδόπουλος');
    await type(m.el.querySelector('#p-notes') as HTMLInputElement, 'Σημείωση με πεζά');
    expect(m.get().last).toBe('ΠΑΠΑΔΟΠΟΥΛΟΣ');
    expect(m.get().notes).toBe('Σημείωση με πεζά');
    expect(m.el.querySelectorAll('.caps-badge').length).toBeGreaterThan(0);
  });
  it('off: as typed and no badge', async () => {
    const m = await mount(false);
    await type(m.el.querySelector('#p-last') as HTMLInputElement, 'παπαδόπουλος');
    expect(m.get().last).toBe('παπαδόπουλος');
    expect(m.el.querySelector('.caps-badge')).toBeNull();
  });
});
