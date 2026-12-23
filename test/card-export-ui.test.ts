// @vitest-environment jsdom
// «Εξαγωγή καρτέλας»: the window.
//
// Purpose: sensitive rows off at the start and never saved, «Όλα» / «Κανένα», the half ticked section, the bottom line,
//   a wrong span, what the three buttons send, the remembered ticks and a hidden function.
// Covering for: src/renderer/features/card-export/ui/ and model/.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { CardPick, CardWho } from '../src/core/card';
import { CardExportButton } from '../src/renderer/features/card-export';
import CardExportDialog from '../src/renderer/features/card-export/ui/CardExportDialog';
import { DEFAULT_PREFS, PrefsCtx, type Prefs } from '../src/renderer/shared/lib/prefs';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/ui';
import { TODAY, richState } from './support/card-world';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const soldier: CardWho = { k: 'p', id: 1 };
const preview = vi.fn(async (_w: CardWho, _p: CardPick) => ({
  css: '',
  warnings: [],
  marks: [],
  ms: 0,
  sheets: [{ name: 'ΚΑΡΤΕΛΑ', pages: 1, html: '<div></div>' }],
}));
const exported = vi.fn(async (_w: CardWho, _p: CardPick, _how: string) => ({
  ok: true as const,
  file: 'C:\\x\\ΚΑΡΤΕΛΑ.xlsx',
  warnings: [],
}));
let root: Root | null = null;
let host: HTMLElement | null = null;
let saved: Prefs = DEFAULT_PREFS;

beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  (window as any).api = { cardPreview: preview, cardExport: exported };
});
afterEach(() => {
  if (root) act(() => root!.unmount());
  host?.remove();
  root = null;
  host = null;
  saved = DEFAULT_PREFS;
  preview.mockClear();
  exported.mockClear();
});

async function open(hide: string[] = [], el?: React.ReactElement) {
  const state = richState();
  state.settings.hide = hide;
  const store: any = { state, today: TODAY, boot: {}, audit: [] };
  const value = { prefs: saved, set: (k: string, v: unknown) => (saved = { ...saved, [k]: v }), rail: false };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      React.createElement(
        ToastProvider,
        null,
        React.createElement(
          StoreCtx.Provider,
          { value: store },
          React.createElement(
            PrefsCtx.Provider,
            { value: value as never },
            el ?? React.createElement(CardExportDialog, { who: soldier, name: 'ΣΤΡ Χ', onClose() {} }),
          ),
        ),
      ),
    );
  });
  await act(async () => new Promise((r) => setTimeout(r, 0)));
}
const all = (s: string) => [...document.body.querySelectorAll<HTMLElement>(s)];
const button = (t: string) => all('button').find((b) => b.textContent?.trim() === t) as HTMLButtonElement;
const press = async (el: HTMLElement) => {
  await act(async () => el.click());
};
const row = (label: string) => all('.cardx__row').find((r) => r.textContent?.startsWith(label))!;
const tick = (label: string) => row(label).querySelector('input')!;
const secrets = () => all('.cardx__secret input') as HTMLInputElement[];
const sentPick = () => exported.mock.calls.at(-1)![1];

describe('the window', () => {
  it('opens with every sensitive row off and the title of the person', async () => {
    await open();
    expect(document.body.textContent).toContain('Εξαγωγή καρτέλας: ΣΤΡ Χ');
    expect(secrets().length).toBeGreaterThan(0);
    expect(secrets().some((i) => i.checked)).toBe(false);
    expect(all('.cardx__in')).toEqual([]);
    expect(preview.mock.calls[0][1].private).toEqual([]);
  });
  it('«Κανένα» closes the three buttons; «Όλα» ticks no sensitive row', async () => {
    await open();
    await press(button('Κανένα'));
    for (const t of ['Αποθήκευση σε Excel', 'Αποθήκευση PDF…', 'Εκτύπωση…']) expect(button(t).disabled).toBe(true);
    await press(button('Όλα'));
    expect(button('Εκτύπωση…').disabled).toBe(false);
    expect(secrets().some((i) => i.checked)).toBe(false);
    await press(button('Εκτύπωση…'));
    expect(sentPick().private).toEqual([]);
    expect(exported.mock.calls[0][2]).toBe('print');
  });
  it('shows a half ticked section, and the sensitive names at the bottom', async () => {
    await open();
    await press(all('.cardx__more')[0]);
    const first = all('.cardx__sub input')[0] as HTMLInputElement;
    const section = all('.cardx__row')[0].querySelector('input')!;
    await press(first);
    expect(section.indeterminate).toBe(true);
    const amka = all('.cardx__secret label').find((l) => l.textContent === 'ΑΜΚΑ')!;
    await press(amka.querySelector('input')!);
    expect(all('.cardx__in')[0].textContent).toBe('Μπαίνουν και: ΑΜΚΑ');
  });
  it('sends the ticks and the way out, and remembers the ordinary ticks only', async () => {
    await open();
    await press(all('.cardx__secret input')[0]);
    await press(tick('Υπογραφές'));
    await press(button('Αποθήκευση σε Excel'));
    expect(exported.mock.calls[0][0]).toEqual(soldier);
    expect(exported.mock.calls[0][2]).toBe('xlsx');
    const pick = sentPick();
    expect(pick.private).toHaveLength(1);
    expect(pick.range).toEqual({ k: 'all' });
    const stored = saved.cardPick!.p!;
    expect(stored.off.length + stored.on.length).toBeGreaterThan(0);
    for (const id of pick.private) expect([...stored.on, ...stored.off]).not.toContain(id);
    expect(JSON.stringify(saved)).not.toContain(pick.private[0]);
    // the next time the window opens: the ticks come back, the sensitive row does not
    const before = stored;
    act(() => root!.unmount());
    host!.remove();
    await open();
    expect(secrets().some((i) => i.checked)).toBe(false);
    await press(button('Αποθήκευση σε Excel'));
    expect(saved.cardPick!.p).toEqual(before);
  });
  it('a failed export remembers nothing', async () => {
    exported.mockResolvedValueOnce({ ok: false, error: 'Δεν γράφτηκε.' } as never);
    await open();
    await press(button('Αποθήκευση PDF…'));
    expect(saved.cardPick).toBeUndefined();
  });
  it('a wrong span keeps the last preview and closes the buttons', async () => {
    await open();
    await press(button('Από – έως'));
    await act(async () => new Promise((r) => setTimeout(r, 300)));
    const asked = preview.mock.calls.length;
    const to = document.getElementById('dr-to') as HTMLInputElement;
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      set.call(to, '01/01/1999');
      to.dispatchEvent(new Event('input', { bubbles: true }));
      to.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    await act(async () => new Promise((r) => setTimeout(r, 1000)));
    expect(button('Εκτύπωση…').disabled).toBe(true);
    expect(preview.mock.calls.length).toBe(asked);
    expect(all('.cardx__page').length).toBe(1);
  });
  it('leaves out the section of a hidden function', async () => {
    await open(['@2', 'guard']);
    expect(all('.cardx__row').some((r) => r.textContent?.startsWith('Υπηρεσίες'))).toBe(false);
    await press(button('Εκτύπωση…'));
    expect(sentPick().closed).toContain('duty');
  });
  it('the button of the card opens the window', async () => {
    await open([], React.createElement(CardExportButton, { who: soldier, name: 'ΣΤΡ Χ' }));
    await press(button('Εξαγωγή καρτέλας…'));
    await act(async () => new Promise((r) => setTimeout(r, 50)));
    expect(document.body.textContent).toContain('Εξαγωγή καρτέλας: ΣΤΡ Χ');
  });
});
