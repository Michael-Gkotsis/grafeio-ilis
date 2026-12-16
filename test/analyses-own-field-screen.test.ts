// @vitest-environment jsdom
// L25.13b «Δικό μου πεδίο»: the page opens from step 1, the user presses terms and signs, the trial runs on the real engine
// behind a fake `analysisRun` (÷0 shows «—», the «Όλοι» row comes from the totals), «Αποθήκευση πεδίου» sends ONE `saveDef`,
// and the saved field shows under «ΔΙΚΑ ΜΟΥ» in step 1 and answers when picked.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { TRIAL_WAIT_MS } from '../src/renderer/pages/analyses/model/useFieldTrial';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const base: AppState = fakeState(16);

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

interface Wire {
  asked: { scope: string; q: Query }[];
  runs: Command[];
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
/** The trial waits `TRIAL_WAIT_MS` after the last press, then asks the formula and each source one at a time. */
const trial = async () => {
  await act(async () => new Promise((r) => setTimeout(r, TRIAL_WAIT_MS + 30)));
  await flush();
};
/** The screen on step 1 of a question (the kind «Πόσες φορές» opens the steps). */
async function show(state: AppState): Promise<Wire> {
  const wire: Wire = { asked: [], runs: [] };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (scope: string, q: Query) => {
      wire.asked.push({ scope, q });
      return runQuery(state, q);
    },
  };
  const store = {
    state,
    today: TODAY,
    tomorrow: '2026-10-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async (c: Command) => {
      wire.runs.push(c);
      return state;
    },
    undoMark: () => ({ label: '', fn() {} }),
  };
  const scope: ScopeValue = { office: null, all: null, loading: false, setScope() {}, notice: null, closeNotice() {} };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      React.createElement(
        ScopeCtx.Provider,
        { value: scope },
        React.createElement(
          StoreCtx.Provider,
          { value: store as never },
          React.createElement(
            StatefulNav,
            null,
            React.createElement(ToastProvider, null, React.createElement(AnalysesScreen)),
          ),
        ),
      ),
    );
  });
  await flush();
  await press([...document.body.querySelectorAll('button')].find((e) => e.textContent?.includes('Νέα ερώτηση…')));
  await press(host.querySelector('[data-kind="howOften"]'));
  return wire;
}
const text = () => host?.textContent ?? '';
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const exact = (t: string) => [...document.body.querySelectorAll('button')].find((e) => e.textContent?.trim() === t);
const has = (t: string) => [...document.body.querySelectorAll('button')].find((e) => e.textContent?.includes(t));
/** Types into a React input. */
const type = async (el: Element | null | undefined, value: string) => {
  if (!el) throw new Error('no field');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  await act(async () => {
    set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flush();
};
const openField = async () => press(has('+ Υπολόγισε κάτι νέο…'));
/** Presses the formula `Υπηρεσίες · Πλήθος ÷ ( Μέρες περιόδου − Μέρες περιόδου )`. */
const divZero = async () => {
  for (const t of ['+ Υπηρεσίες · Πλήθος', '÷', '(', '+ Μέρες περιόδου', '−', '+ Μέρες περιόδου', ')'])
    await press(t.startsWith('+') ? has(t) : exact(t));
};

describe('«Δικό μου πεδίο» on the screen', () => {
  it('opens from step 1; the row says why it is not whole, and «Με λόγια» says it when it is', async () => {
    await show(base);
    expect(text()).toContain('Έτοιμα');
    expect(text()).toContain('Δικά μου');
    await openField();
    expect(host?.querySelector('h1')?.textContent).toBe('Δικό μου πεδίο');
    expect(text()).toContain('Πάτησε ένα στοιχείο για να αρχίσεις.');
    expect(
      exact('Αποθήκευση πεδίου')?.getAttribute('aria-disabled') === 'true' ||
        exact('Αποθήκευση πεδίου')?.hasAttribute('disabled'),
    ).toBe(true);
    await press(has('+ Υπηρεσίες · Πλήθος'));
    await press(exact('−'));
    expect(text()).toContain('Λείπει ένας αριθμός μετά το «−»');
    await press(exact('⌫'));
    expect(text()).toContain('Με λόγια: ');
    expect(text()).toContain('πλήθος (Υπηρεσίες)');
    await press(exact('Άκυρο'));
    expect(text()).toContain('1. Τι μετράς');
  });
  it('the trial shows «—» for a division by 0 and the «Όλοι» row, with the check lines', async () => {
    const wire = await show(base);
    await openField();
    await divZero();
    await trial();
    const asked = wire.asked.filter((a) => a.q.by?.[0]?.field === '$who');
    expect(asked.length).toBeGreaterThanOrEqual(2);
    expect(asked[0].q.measure.kind).toBe('formula');
    const rows = [...host!.querySelectorAll('.an__trial tbody tr')];
    expect(rows.length).toBeGreaterThan(1);
    expect(rows[0].textContent).toContain('—');
    expect(host?.querySelector('.an__trial-sum')?.textContent).toMatch(/^Όλοι \(\d+\)/);
    expect(host?.querySelector('.an__trial-sum')?.textContent).toContain('—');
    expect(text()).toContain('Έλεγχοι της εφαρμογής');
    expect(text()).toContain('Διαίρεση με 0');
    // the denominator of the totals is 0 too, so the total row has no value and the check says so (the pure test has the numbers)
    expect(text()).toContain('«Όλοι» δεν έχει τιμή');
  });
  it('«Αποθήκευση πεδίου» sends ONE saveDef with the formula, returns to the steps and measures the field', async () => {
    const wire = await show(base);
    await openField();
    await type(host?.querySelector('#an-field-name'), 'Υπηρεσίες ανά 10 μέρες');
    for (const t of ['+ Υπηρεσίες · Πλήθος', '÷', '+ Μέρες περιόδου', '×'])
      await press(t.startsWith('+') ? has(t) : exact(t));
    await press(exact('Αριθμός…'));
    await type(host?.querySelector('input[aria-label="Αριθμός"]'), '10');
    await press(exact("Βάλ' τον"));
    await press(exact('Αποθήκευση πεδίου'));
    const saves = wire.runs.filter((c) => c.t === 'saveDef');
    expect(saves).toHaveLength(1);
    const def = (saves[0] as Extract<Command, { t: 'saveDef' }>).def;
    expect(def).toMatchObject({ kind: 'field', id: 'f1', name: 'Υπηρεσίες ανά 10 μέρες', per: 'person' });
    expect(def.kind === 'field' && def.expr).toEqual({
      t: 'op',
      op: 'times',
      a: { t: 'op', op: 'div', a: { t: 'leaf', source: 'duties', measure: { kind: 'count' } }, b: { t: 'days' } },
      b: { t: 'num', v: 10 },
    });
    expect(text()).toContain('1. Τι μετράς');
    // the field just saved is what the question measures now
    expect(text()).toContain('Μετράς δικό σου πεδίο.');
  });
  it('a saved field shows under «Δικά μου»; picking it asks the engine with that field', async () => {
    const field = {
      id: 'f1',
      kind: 'field' as const,
      name: 'Υπηρεσίες ανά 10 μέρες',
      per: 'person' as const,
      expr: {
        t: 'op' as const,
        op: 'div' as const,
        a: { t: 'leaf' as const, source: 'duties' as const, measure: { kind: 'count' as const } },
        b: { t: 'days' as const },
      },
    };
    const wire = await show({ ...base, anaDefs: [field] });
    const rowEl = [...host!.querySelectorAll('.an__opt')].find((e) =>
      e.textContent?.includes('ƒ Υπηρεσίες ανά 10 μέρες'),
    );
    expect(rowEl?.textContent).toContain('ανά άτομο');
    await press(rowEl);
    const last = wire.asked[wire.asked.length - 1];
    expect(last.q.own?.[0].label).toBe('Υπηρεσίες ανά 10 μέρες');
    expect(last.q.measure).toMatchObject({ kind: 'mean' });
    expect(host?.querySelector('.an__error')).toBeNull();
    expect(host?.querySelector('.an__opt.is-on')?.textContent).toContain('ƒ Υπηρεσίες');
    expect(text()).toContain('Μετράς δικό σου πεδίο.');
    // a chip of the field on the page opens it for editing
    await press(exact('Άλλαξε το πεδίο'));
    expect(host?.querySelector('h1')?.textContent).toBe('Δικό μου πεδίο');
    expect((host?.querySelector('#an-field-name') as HTMLInputElement | null)?.value).toBe('Υπηρεσίες ανά 10 μέρες');
  });
});
