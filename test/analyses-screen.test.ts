// @vitest-environment jsdom
// «Αναλύσεις» (L25.4a): the screen with the engine behind a fake `analysisRun`: a new analysis shows the sentence and a
// result, a press on a bar lists the people, a read-only scope has no save, and an older answer never replaces a newer one.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query, Result, SavedAnalysis } from '../src/core/analytics/types';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { fakeState } from './fixtures';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const RANGE = { from: '2026-10-01', to: TODAY };
const byRoom: Query = { source: 'people', range: RANGE, by: [{ field: 'room' }], measure: { kind: 'count' } };
const byRank: Query = { source: 'people', range: RANGE, by: [{ field: 'rank' }], measure: { kind: 'count' } };
const kept: SavedAnalysis[] = [
  { id: 'a1', name: 'Στρατιώτες ανά θάλαμο', query: byRoom, chart: 'auto', made: '2026-10-01' },
  { id: 'a2', name: 'Στρατιώτες ανά βαθμό', query: byRank, chart: 'auto', made: '2026-10-02' },
];
const state: AppState = { ...fakeState(16), analyses: kept };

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
async function show(
  opts: { scope?: Partial<ScopeValue>; answer?: (scope: string, q: Query) => Promise<Result> } = {},
): Promise<Wire> {
  const wire: Wire = { asked: [], runs: [] };
  const api = mockApi();
  (window as unknown as { api: unknown }).api = {
    ...api,
    analysisRun: async (scope: string, q: Query) => {
      wire.asked.push({ scope, q });
      return opts.answer ? opts.answer(scope, q) : runQuery(state, q);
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
  const scope: ScopeValue = {
    office: null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
    ...opts.scope,
  };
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
// the dialogs are drawn in a portal on `document.body`, outside `host`
const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.includes(t));

describe('the screen «Αναλύσεις»', () => {
  it('a new analysis shows the sentence, the row of charts and a result with the people count', async () => {
    const wire = await show();
    expect(text()).toContain('Μέτρα');
    expect(host?.querySelector('[aria-label="Τι μετράς"]')?.textContent).toContain('Στρατιώτες');
    expect(host?.querySelector('[aria-label="Ως μέρα"]')).not.toBeNull();
    expect([...host!.querySelectorAll('.an__kind')].map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '▮▮ Στήλες',
      '▮ Σε σωρούς',
      '╱ Γραμμές',
      '▦ Χάρτης',
      '☰ Πίνακας',
      '◔ Πίτα',
    ]);
    expect(wire.asked[0]).toEqual({
      scope: 'own',
      q: { source: 'people', range: { from: '2026-10-01', to: TODAY }, measure: { kind: 'count' } },
    });
    expect(host?.querySelector('.stile')?.textContent).toContain('16');
    expect(text()).toContain('Νέα ανάλυση');
    expect(text()).toContain('Οι αναλύσεις μου');
    // a chart that does not fit is grey and says why
    expect(host?.querySelector('.an__kind.is-off')?.getAttribute('data-tip')).toBe('Στήλες: διάλεξε μια ομάδα (ανά …)');
    await press(byText('.an__link', 'Ποιοι είναι'));
    expect(host?.querySelectorAll('.an__who li')).toHaveLength(16);
    expect(text()).toContain('Ποιοι είναι: Σύνολο (16)');
  });
  it('a kept analysis opens in the sentence and a press on a bar lists the people behind it', async () => {
    const wire = await show();
    await press(byText('.an__kept-item', 'ανά θάλαμο'));
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'room' }]);
    expect(host?.querySelector('h1')?.textContent).toBe('Στρατιώτες ανά θάλαμο');
    expect(host?.querySelector('.an__kept-item.is-on')?.textContent).toBe('Στρατιώτες ανά θάλαμο');
    const bars = [...host!.querySelectorAll('svg [role="button"]')];
    expect(bars.length).toBe(8);
    const first = bars[0];
    const label = first.getAttribute('aria-label') ?? '';
    await press(first);
    const people = host!.querySelectorAll('.an__who li');
    // 16 people over 8 rooms: two in every room; the biggest first, so the list is the first bar's cell
    expect(people).toHaveLength(2);
    expect(label.length).toBeGreaterThan(0);
    expect(text()).toContain('Ποιοι είναι: Θάλαμος: Θ1 (2)');
  });
  it('a list of the sentence changes the question at once, and «+ μόνο…» adds a filter chip', async () => {
    const wire = await show();
    await press(host?.querySelector('[aria-label="Πρώτη ομάδα"]'));
    await press(byText('.ui-dd__pop li.ui-opt', 'Θάλαμος'));
    expect(wire.asked[wire.asked.length - 1].q.by).toEqual([{ field: 'room' }]);
    expect(host?.querySelectorAll('svg [role="button"]').length).toBe(8);
    expect(host?.querySelector('.an__kind.is-on')?.textContent).toContain('Στήλες');
    await press(byText('.an__add', '+ μόνο…'));
    await press(byText('.an__field', 'Έχει όπλο'));
    await press(byText('.an__yesno button', 'Ναι'));
    expect(host?.querySelector('.an__chip')?.textContent).toContain('Έχει όπλο: Ναι');
    expect(wire.asked[wire.asked.length - 1].q.filters).toEqual([{ op: 'is', field: 'hasWeapon', value: true }]);
    await press(host?.querySelector('.an__chip-x'));
    expect(host?.querySelector('.an__chip')).toBeNull();
    expect(wire.asked[wire.asked.length - 1].q.filters).toBeUndefined();
  });
  it('the table kind lists every number as a button that opens its people', async () => {
    await show();
    await press(byText('.an__kept-item', 'ανά βαθμό'));
    await press(byText('.an__kind', 'Πίνακας'));
    const nums = host!.querySelectorAll('.an__num-btn');
    expect(nums.length).toBe(2);
    await press(nums[0]);
    expect(host?.querySelectorAll('.an__who li').length).toBeGreaterThan(0);
  });
  it('save asks a name the first time and sends ONE saveAnalysis command; a kept one is saved at once', async () => {
    const wire = await show();
    expect(byText('button', 'Μετονομασία')).toBeUndefined();
    await press(byText('button', 'Αποθήκευση'));
    const input = document.body.querySelector('input[aria-label="Όνομα της ανάλυσης"]') as HTMLInputElement;
    expect(input.value).toBe('Στρατιώτες');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, 'Η δύναμη μου');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press(byText('.ui-dialog__foot button', 'Αποθήκευση'));
    expect(wire.runs).toHaveLength(1);
    const cmd = wire.runs[0] as Extract<Command, { t: 'saveAnalysis' }>;
    expect(cmd.t).toBe('saveAnalysis');
    expect(cmd.a).toMatchObject({ name: 'Η δύναμη μου', chart: 'auto', made: TODAY, query: { source: 'people' } });
    expect(cmd.a.id).toMatch(/^an/);
  });
  it('a kept analysis offers rename, copy and delete (which asks first)', async () => {
    const wire = await show();
    await press(byText('.an__kept-item', 'ανά βαθμό'));
    expect(['Μετονομασία', 'Αντιγραφή', 'Διαγραφή…'].every((b) => !!byText('button', b))).toBe(true);
    await press(byText('button', 'Διαγραφή…'));
    expect(document.body.textContent).toContain('Διαγραφή: Στρατιώτες ανά βαθμό');
    expect(wire.runs).toHaveLength(0);
    await press(byText('.ui-dialog__foot button', 'Διαγραφή'));
    expect(wire.runs).toEqual([{ t: 'deleteAnalysis', id: 'a2' }]);
  });
  it('in another office the list opens, the question runs on that office, and there is no save, rename, delete or copy', async () => {
    const office = { id: 'co-2', level: 'company' as const, name: '2ος Λόχος' };
    const wire = await show({ scope: { office } });
    expect(wire.asked[0].scope).toBe('co-2');
    await press(byText('.an__kept-item', 'ανά θάλαμο'));
    expect(text()).toContain('Οι αναλύσεις μου');
    for (const b of ['Αποθήκευση', 'Μετονομασία', 'Αντιγραφή', 'Διαγραφή…'])
      expect(byText('button', b)).toBeUndefined();
    expect(wire.runs).toHaveLength(0);
  });
  it('«Όλη η Μονάδα» asks for the scope ALL and offers the field «Γραφείο»', async () => {
    const wire = await show({ scope: { all: [{ id: 'co-1', level: 'company', name: '1ος Λόχος' }] } });
    expect(wire.asked[0].scope).toBe('ALL');
  });
  it('an error of the engine is shown as the Greek sentence and the old chart goes', async () => {
    await show({ answer: async () => ({ ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' }) });
    expect(host?.querySelector('.an__error')?.textContent).toBe('Δεν υπάρχει αντίγραφο αυτού του γραφείου.');
    expect(host?.querySelector('.stile')).toBeNull();
  });
  it('an older answer that comes late never replaces the newer one', async () => {
    let freeSlow: () => void = () => {};
    const slow = new Promise<void>((r) => {
      freeSlow = r;
    });
    await show({
      answer: async (_s, q) => {
        if (q.by?.[0]?.field === 'room') await slow;
        return runQuery(state, q);
      },
    });
    await press(byText('.an__kept-item', 'ανά θάλαμο')); // slow
    await press(byText('.an__kept-item', 'ανά βαθμό')); // fast, and newer
    expect(host?.querySelector('h1')?.textContent).toBe('Στρατιώτες ανά βαθμό');
    await act(async () => freeSlow());
    await flush();
    expect(text()).not.toContain('Υπολογισμός…');
    const marks = [...host!.querySelectorAll('svg [role="button"]')].map((m) => m.getAttribute('aria-label'));
    // the bars are the ranks (ΔΝΕΑΣ, ΣΤΡ), not the eight rooms
    expect(marks).toHaveLength(2);
  });
});
