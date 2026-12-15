// @vitest-environment jsdom
// «Δικό μου μέγεθος» (L25.7) on the screen: the window opens from the list «Πράξη», a % formula with a filter on each side
// reaches `analysisRun`, «Τα μεγέθη μου» lists a kept formula, and «Άκυρο» keeps the old measure.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { FormulaMeasure, Query, SavedAnalysis } from '../src/core/analytics/types';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { draftOf, measureOf, minePicks } from '../src/renderer/pages/analyses/model/formula';
import { withSource } from '../src/renderer/pages/analyses/model/edit';
import { sentenceText, titleOf, unitOf } from '../src/renderer/pages/analyses/model/view';
import { READY } from '../src/core/analytics/questions';
import { fakeState } from './fixtures';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const RANGE = { from: '2026-10-01', to: TODAY };
const armed = { op: 'is' as const, field: 'hasWeapon', value: true };
const mine: FormulaMeasure = {
  kind: 'formula',
  a: { m: { kind: 'count' }, only: [armed] },
  op: 'pct',
  b: { m: { kind: 'count' } },
};
const kept = (id: string, measure: Query['measure'], source: Query['source'] = 'people'): SavedAnalysis => ({
  id,
  name: 'Η ανάλυση ' + id,
  query: { source, range: RANGE, measure },
  chart: 'auto',
  made: '2026-10-01',
});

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

const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
async function show(analyses: SavedAnalysis[] = []): Promise<Query[]> {
  const state: AppState = { ...fakeState(16), analyses };
  const asked: Query[] = [];
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (_scope: string, q: Query) => {
      asked.push(q);
      return runQuery(state, q);
    },
  };
  const store = {
    state,
    today: TODAY,
    tomorrow: '2026-10-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async () => state,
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
          React.createElement(ToastProvider, null, React.createElement(AnalysesScreen)),
        ),
      ),
    );
  });
  await flush();
  return asked;
}
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.includes(t));
const opList = () => document.body.querySelector('.an__sentence [aria-label="Πράξη"]');
const last = (asked: Query[]): Query => asked[asked.length - 1];
/** «Από την αρχή…», then the list «Πράξη» opens on «Δικό μου μέγεθος…». */
async function openWindow() {
  await press(byText('button', 'Από την αρχή…'));
  await press(opList());
  await press(byText('.ui-dd__pop li.ui-opt', 'Δικό μου μέγεθος…'));
}
/** «+ Πρόσθεσε» of a side, then «Έχει όπλο» with the answer. */
async function addWeapon(side: string, answer: 'Ναι' | 'Όχι') {
  await press(document.body.querySelector('[aria-label="' + side + ': πρόσθεσε φίλτρο"]'));
  await press(byText('.an__field', 'Έχει όπλο'));
  await press(byText('.an__yesno button', answer));
}

describe('the window «Δικό μου μέγεθος»', () => {
  it('builds a % formula with a filter on each side, and the question gets it', async () => {
    const asked = await show();
    await openWindow();
    expect(document.body.querySelector('.anf')).not.toBeNull();
    await addWeapon('Πρώτο', 'Ναι');
    await addWeapon('Δεύτερο', 'Όχι');
    expect(document.body.querySelector('input[aria-label="Όνομα του μεγέθους"]')?.getAttribute('placeholder')).toBe(
      'Πλήθος (μόνο Έχει όπλο: Ναι) ÷ Πλήθος (μόνο Έχει όπλο: Όχι) (%)',
    );
    await press(byText('.ui-dialog__foot button', 'Εντάξει'));
    expect(document.body.querySelector('.anf')).toBeNull();
    expect(last(asked).measure).toEqual({
      kind: 'formula',
      a: { m: { kind: 'count' }, only: [{ op: 'is', field: 'hasWeapon', value: true }] },
      op: 'pct',
      b: { m: { kind: 'count' }, only: [{ op: 'is', field: 'hasWeapon', value: false }] },
    });
    // the list shows the words of the formula, and «Άλλαξε…» opens the window on it
    expect(opList()?.textContent).toContain('Πλήθος (μόνο Έχει όπλο: Ναι) ÷ Πλήθος (μόνο Έχει όπλο: Όχι) (%)');
    await press(byText('button', 'Άλλαξε…'));
    expect(document.body.querySelector('.anf')).not.toBeNull();
    expect(document.body.querySelectorAll('.anf .an__chip')).toHaveLength(2);
  });
  it('«Άκυρο» keeps the old measure', async () => {
    const asked = await show();
    await openWindow();
    await addWeapon('Πρώτο', 'Ναι');
    await press(byText('.ui-dialog__foot button', 'Άκυρο'));
    expect(document.body.querySelector('.anf')).toBeNull();
    expect(last(asked).measure).toEqual({ kind: 'count' });
    expect(opList()?.textContent).toContain('Πλήθος');
  });
  it('«Τα μεγέθη μου» lists the formulas of the kept analyses of this source, once each', async () => {
    const asked = await show([
      kept('a1', mine),
      kept('a2', mine),
      kept('a3', { ...mine, label: 'Άλλο' }),
      kept('a4', { ...mine, op: 'div' }, 'status'),
    ]);
    await press(byText('button', 'Από την αρχή…'));
    await press(opList());
    const pop = document.body.querySelector('.ui-dd__pop');
    expect(pop?.querySelector('.ui-dd__grp')?.textContent?.toLowerCase()).toBe('τα μεγέθη μου');
    const items = [...(pop?.querySelectorAll('li.ui-opt') ?? [])].map((e) => e.textContent);
    expect(items.filter((t) => t?.includes('Πλήθος (μόνο Έχει όπλο: Ναι) ÷ Πλήθος (%)'))).toHaveLength(1);
    await press(byText('.ui-dd__pop li.ui-opt', 'Πλήθος (μόνο Έχει όπλο: Ναι) ÷ Πλήθος (%)'));
    expect(last(asked).measure).toEqual(mine);
  });
});

describe('the pure rules of the window', () => {
  it('a draft goes round to the same measure; a part with no filter has no `only`', () => {
    expect(measureOf(draftOf(mine))).toEqual(mine);
    expect(measureOf(draftOf({ kind: 'count' }))).toEqual({
      kind: 'formula',
      a: { m: { kind: 'count' } },
      op: 'pct',
      b: { m: { kind: 'count' } },
    });
  });
  it('a change of source drops a formula whose fields the new source does not have', () => {
    const q: Query = { source: 'people', range: RANGE, measure: mine };
    expect(withSource(q, 'people', false).measure).toEqual(mine);
    expect(withSource(q, 'papers', false).measure).toEqual({ kind: 'count' });
  });
  it('minePicks reads the kept analyses: the same {a, op, b} once, a name does not make another', () => {
    const picks = minePicks([kept('a', mine), kept('b', { ...mine, label: 'Άλλο όνομα' })], 'people');
    expect(picks.map((p) => p.value)).toEqual(['mine:0']);
  });
  it('the title, the sentence and the unit use the words of the formula; a % formula has the unit %', () => {
    const ready = READY.find((r) => r.id === 'force-armed-pct');
    if (!ready) throw new Error('no question');
    const q: Query = { ...ready.query, range: RANGE };
    const words = 'Ένοπλοι (Σ.Ι. όχι άοπλος) ÷ Σε δύναμη (στρατιώτες) (%)';
    expect(titleOf(q)).toBe('Μεγέθη της μέρας · ' + words + ' ανά μέρα');
    expect(sentenceText(q)).toContain('(' + words + ')');
    expect(unitOf(q)).toBe('%');
    expect(unitOf({ ...q, measure: { ...(q.measure as FormulaMeasure), op: 'minus' } })).toBe('');
  });
});
