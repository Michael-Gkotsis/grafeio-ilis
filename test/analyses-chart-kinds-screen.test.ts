// @vitest-environment jsdom
// «Αναλύσεις» L25.15: the kinds of the answer page on the screen with the engine behind a fake `analysisRun`: the distribution
// (its own two questions, its bars, the people of a bucket, its Excel sheet), the pie, the 100% stacks, and the reason a grey
// kind gives. Every kind draws ONE `svg.chart__svg`, the one the Excel takes its picture from.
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
import { StatefulNav } from './support/stateful-nav';
import { world } from './support/analyses-people-world';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-15';
const DUTY_DAYS = { from: '2026-12-07', to: '2026-12-13' };
const duties: Query = {
  source: 'duties',
  range: DUTY_DAYS,
  filters: [{ op: 'is', field: 'filled', value: true }],
  measure: { kind: 'count' },
};
const kept: SavedAnalysis[] = [
  { id: 'k1', name: 'Πόσες υπηρεσίες έκαναν', query: duties, chart: 'dist', made: '2026-12-01' },
  {
    id: 'k2',
    name: 'Στρατιώτες ανά θάλαμο',
    query: { source: 'people', range: DUTY_DAYS, by: [{ field: 'room' }], measure: { kind: 'count' } },
    chart: 'pie',
    made: '2026-12-01',
  },
  {
    id: 'k3',
    name: 'Θάλαμος και Σ.Ι.',
    query: { source: 'people', range: DUTY_DAYS, by: [{ field: 'room' }, { field: 'si' }], measure: { kind: 'count' } },
    chart: 'stacked100',
    made: '2026-12-01',
  },
  {
    id: 'k4',
    name: 'Υπηρεσίες ανά μέρα',
    query: { ...duties, by: [{ field: 'day', by: 'day' }] },
    chart: 'pie',
    made: '2026-12-01',
  },
];
// five soldiers with duties (four with 2, one with 1) and three with none
const state: AppState = { ...world(8), analyses: kept };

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
  opts: { scope?: Partial<ScopeValue>; answer?: (scope: string, q: Query) => Promise<Result>; home?: boolean } = {},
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
  // L25.12: the screen opens on «Τι παρακολουθώ»; these tests are about the start page, which «Νέα ερώτηση…» opens
  if (!opts.home) {
    const ask = [...document.body.querySelectorAll('button')].find((e) => e.textContent?.includes('Νέα ερώτηση…'));
    await act(async () => {
      ask?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await flush();
  }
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

const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.includes(t));
const row = (t: string) => byText('.an__qrow', t);
const exact = (t: string) => [...document.body.querySelectorAll('button')].find((e) => e.textContent?.trim() === t);
const svgCount = () => host?.querySelectorAll('svg.chart__svg').length;

describe('the distribution', () => {
  it('asks the number cut by the person and the people of the strength, draws the buckets, and a press lists the people', async () => {
    const wire = await show();
    await press(row('Πόσες υπηρεσίες έκαναν'));
    const asked = wire.asked.map((a) => a.q);
    expect(asked.some((q) => q.source === 'duties' && q.by?.[0]?.field === '$who')).toBe(true);
    expect(asked.some((q) => q.source === 'people' && q.by?.[0]?.field === '$who')).toBe(true);
    expect(svgCount()).toBe(1);
    expect(byText('.an__seg-btn', 'Κατανομή')?.classList.contains('is-on')).toBe(true);
    const bars = [...host!.querySelectorAll('svg [role="button"]')];
    // 0, 1 and 2 duties
    expect(bars).toHaveLength(3);
    await press(bars[0]);
    expect(host!.querySelectorAll('.an__answer-grid .an__who li')).toHaveLength(3);
    expect(text()).toContain('Ποιοι είναι: Έκαναν 0 (3)');
    expect(byText('button', 'Άνοιξε ως πίνακα ατόμων')).toBeUndefined();
  });
  it('the way back to the one number is «Ένας αριθμός»; the Excel sheet of the distribution holds the buckets', async () => {
    const sent: { sheets: { heads: string[]; rows: unknown[][] }[] }[] = [];
    await show();
    (window as unknown as { api: Record<string, unknown> }).api.exportAnalysis = async (
      _t: string,
      sheets: never[],
    ) => {
      sent.push({ sheets });
      return { ok: true, file: 'C:/x.xlsx', warnings: [] };
    };
    await press(row('Πόσες υπηρεσίες έκαναν'));
    await press(exact('Αποθήκευση σε Excel'));
    expect(sent[0].sheets[0].heads).toEqual(['Πόσες φορές', 'Άτομα']);
    expect(sent[0].sheets[0].rows).toEqual([
      ['0', 3],
      ['1', 1],
      ['2', 4],
    ]);
    await press(exact('Ένας αριθμός'));
    expect(host?.querySelector('.stile')).not.toBeNull();
    expect(svgCount()).toBe(0);
  });
});

describe('the pie and the 100% stacks', () => {
  it('a pie of the rooms: one svg, the percent at each slice, a press lists the people', async () => {
    await show();
    await press(row('Στρατιώτες ανά θάλαμο'));
    expect(svgCount()).toBe(1);
    expect(host?.querySelectorAll('.chart__slice').length).toBeGreaterThanOrEqual(2);
    expect(host?.textContent).toMatch(/\d+(,\d)?%/);
    expect(byText('.an__seg-btn', 'Πίτα')?.classList.contains('is-on')).toBe(true);
    await press(host?.querySelector('svg .chart__mark'));
    expect(host!.querySelectorAll('.an__answer-grid .an__who li').length).toBeGreaterThan(0);
  });
  it('100% stacks of room and Σ.Ι.: one svg, «Ποσοστά, όχι άτομα»', async () => {
    await show();
    await press(row('Θάλαμος και Σ.Ι.'));
    expect(svgCount()).toBe(1);
    expect(text()).toContain('Ποσοστά, όχι άτομα');
    expect(byText('.an__seg-btn', '100% σε σωρό')?.classList.contains('is-on')).toBe(true);
  });
  it('a pie of 7 days does not fit: the chart falls back, and the button says why with the number of parts', async () => {
    await show();
    await press(row('Υπηρεσίες ανά μέρα'));
    const pie = byText('.an__seg-btn', 'Πίτα');
    expect(pie?.getAttribute('aria-disabled')).toBe('true');
    expect(pie?.classList.contains('is-on')).toBe(false);
    expect(pie?.getAttribute('aria-label')).toContain('μόνο 2 έως 5 κομμάτια ενός συνόλου (εδώ 7)');
    expect(host?.querySelector('.an__why')?.textContent).toContain('(εδώ 7)');
    expect(host?.querySelectorAll('.chart__slice')).toHaveLength(0);
    expect(svgCount()).toBe(1);
  });
});
