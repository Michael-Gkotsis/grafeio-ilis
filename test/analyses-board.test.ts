// @vitest-environment jsdom
// «Αναλύσεις» L25.6: the «Πίνακας ελέγχου» on the screen: the first page, the period, the four tiles, an error in a card, the dialog.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDays } from '../src/core/lib/dates';
import { runQuery } from '../src/core/analytics/query';
import { spanRange } from '../src/core/analytics/questions';
import type { Query, Result, SavedAnalysis } from '../src/core/analytics/types';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { dayValue, emptyLine, tileViews } from '../src/renderer/pages/analyses/model/board';
import { fakeState } from './fixtures';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const Q = (source: Query['source'], extra: Partial<Query> = {}): Query => ({
  source,
  range: { from: '2026-01-01', to: '2026-01-02' },
  measure: { kind: 'count' },
  ...extra,
});
const card = (id: string, o: Partial<SavedAnalysis> = {}): SavedAnalysis => ({
  id,
  name: 'Κάρτα ' + id,
  query: Q('people'),
  chart: 'auto',
  made: '2026-10-01',
  ...o,
});
const base = fakeState(16);
const withCards = (list: SavedAnalysis[]): AppState => ({ ...base, analyses: list });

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
// the board asks one question at a time with a macrotask between them
const settle = async (n = 14) => {
  for (let i = 0; i < n; i++) await act(async () => new Promise((r) => setTimeout(r, 5)));
  await flush();
};
async function show(
  state: AppState,
  opts: { scope?: Partial<ScopeValue>; answer?: (q: Query) => Result | undefined } = {},
): Promise<Wire> {
  const wire: Wire = { asked: [], runs: [] };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (scope: string, q: Query) => {
      wire.asked.push({ scope, q });
      return opts.answer?.(q) ?? runQuery(state, q);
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
const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.includes(t));

describe('the first page', () => {
  it('opens on the board when a card is pinned, with the four tiles and the cards in order', async () => {
    await show(withCards([card('b', { pin: 2 }), card('a', { pin: 1, wide: true }), card('c')]));
    await settle();
    expect(text()).toContain('Πίνακας ελέγχου');
    expect(host!.querySelectorAll('[data-tile]')).toHaveLength(4);
    const ids = [...host!.querySelectorAll('[data-card]')].map((e) => e.getAttribute('data-card'));
    expect(ids).toEqual(['a', 'b']);
    expect(host!.querySelector('[data-card="a"]')?.className).toContain('an__bcard--wide');
    expect(host!.querySelector('.an__rcards')).toBeNull();
  });
  it('opens on the gallery when nothing is pinned, and the board has its row in the list', async () => {
    const wire = await show(withCards([card('c')]));
    expect(text()).toContain('Έτοιμες αναλύσεις');
    expect(wire.asked).toHaveLength(0);
    await press(byText('.an__kept-board', 'Πίνακας ελέγχου'));
    await settle();
    expect(text()).toContain('Ο πίνακας δεν έχει κάρτες ακόμα');
    expect(host!.querySelectorAll('[data-tile]')).toHaveLength(4);
  });
  it('marks a pinned analysis in the list', async () => {
    await show(withCards([card('a', { pin: 1 }), card('c')]));
    expect(host!.querySelectorAll('.an__kept-pin')).toHaveLength(1);
  });
});

describe('the questions', () => {
  it('asks the 4 tiles and then the cards, one at a time, with the range of the period; a new period asks the cards again', async () => {
    const wire = await show(withCards([card('a', { pin: 1 }), card('b', { pin: 2 })]));
    await settle();
    const tiles = wire.asked.slice(0, 4).map((a) => a.q.source);
    expect(tiles).toEqual(['hkai', 'hkai', 'hkai', 'duties']);
    expect(wire.asked[0].q.range).toEqual({ from: addDays(TODAY, -7), to: TODAY });
    expect(wire.asked[3].q.range).toEqual({ from: '2026-10-16', to: '2026-10-16' });
    const cards = wire.asked.slice(4);
    expect(cards).toHaveLength(2);
    expect(cards[0].q.range).toEqual(spanRange('month', TODAY));
    const before = wire.asked.length;
    await press(host!.querySelector('[aria-label="Περίοδος"]'));
    await press(byText('[role=option]', 'Σήμερα'));
    await settle();
    const again = wire.asked.slice(before).filter((a) => a.q.source === 'people');
    expect(again).toHaveLength(2);
    expect(again.every((a) => a.q.range.from === TODAY && a.q.range.to === TODAY)).toBe(true);
  });
  it('a card whose question fails shows its error', async () => {
    await show(withCards([card('a', { pin: 1 })]), {
      answer: (q) => (q.source === 'people' ? { ok: false, error: 'Δεν γίνεται αυτή η ερώτηση' } : undefined),
    });
    await settle();
    expect(host!.querySelector('[data-card="a"] [role=alert]')?.textContent).toBe('Δεν γίνεται αυτή η ερώτηση');
  });
});

describe('the tile words', () => {
  const table = (rows: [string, number][]): Result => ({
    ok: true,
    cols: [{ key: 'x', label: 'Σύνολο' }],
    rows: rows.map(([key]) => ({ key, label: key })),
    cells: rows.map(([, v]) => [v]),
    ids: rows.map(() => [[]]),
    who: rows.map(() => [[]]),
    rowTotals: rows.map(([, v]) => v),
    colTotals: [0],
    total: rows.reduce((s, [, v]) => s + v, 0),
    missing: [],
  });
  const ans = (rows: [string, number][]) => ({ state: 'query' as const, q: Q('hkai'), table: table(rows) as never });
  it('says the changes, the share and the empty seats', () => {
    const y = addDays(TODAY, -1);
    const w = addDays(TODAY, -7);
    const [t, a, p, e] = tileViews(
      {
        'tile:total': ans([
          [w, 463],
          [TODAY, 469],
        ]),
        'tile:avail': ans([[TODAY, 422]]),
        'tile:apo': ans([
          [y, 26],
          [TODAY, 30],
        ]),
        'tile:empty': {
          ...ans([
            ['Φρουρά', 2],
            ['Θαλαμοφύλακες', 1],
            ['Άλλη', 0],
          ]),
        },
      },
      TODAY,
    );
    expect(t).toMatchObject({ label: 'Δύναμη', value: '469', sub: '+6 από την περασμένη εβδομάδα' });
    expect(a).toMatchObject({ label: 'Διαθέσιμοι', value: '422', sub: '90% της δύναμης' });
    expect(p).toMatchObject({ label: 'Απόντες', value: '30', sub: '+4 από χθες' });
    expect(e).toMatchObject({ label: 'Κενές θέσεις αύριο', value: '3', sub: '⚠ Φρουρά 2, Θαλαμοφύλακες 1' });
  });
  it('says the same week, a fall, and all seats full', () => {
    const w = addDays(TODAY, -7);
    const views = tileViews(
      {
        'tile:total': ans([
          [w, 5],
          [TODAY, 5],
        ]),
        'tile:apo': ans([
          [addDays(TODAY, -1), 5],
          [TODAY, 3],
        ]),
      },
      TODAY,
    );
    expect(views[0].sub).toBe('ίδια με την περασμένη εβδομάδα');
    expect(views[2].sub).toBe('−2 από χθες');
    expect(views[3]).toMatchObject({ value: '…' });
    expect(emptyLine(table([['Φρουρά', 0]]) as never)).toBe('✓ Όλες γεμάτες');
    expect(dayValue(table([['2026-01-01', 4]]) as never, '2026-01-02')).toBe(0);
  });
});

describe('«Άλλαξε τις κάρτες»', () => {
  it('saves ONE setBoard with the new order, the width and a ready question', async () => {
    const wire = await show(withCards([card('a', { pin: 1 }), card('b', { pin: 2 })]));
    await settle();
    await press(byText('button', 'Άλλαξε τις κάρτες'));
    await press(document.body.querySelector('[aria-label="Κάτω: Κάρτα a"]'));
    await press(document.body.querySelector('[aria-label="Φαρδιά: Κάρτα a"]'));
    await press(
      document.body.querySelector('[data-ready-add="force-today"]') ?? document.body.querySelector('[data-ready-add]'),
    );
    await press(byText('button', 'Αποθήκευση'));
    expect(wire.runs).toHaveLength(1);
    const c = wire.runs[0] as Extract<Command, { t: 'setBoard' }>;
    expect(c.t).toBe('setBoard');
    expect(c.cards.map((x) => x.id).slice(0, 2)).toEqual(['b', 'a']);
    expect(c.cards[1].wide).toBe(true);
    expect(c.cards).toHaveLength(3);
    expect(c.add).toHaveLength(1);
    expect(c.cards[2].id).toBe(c.add![0].key);
  });
  it('is hidden in a read-only scope, and the board still shows', async () => {
    await show(withCards([card('a', { pin: 1 })]), {
      scope: { office: { id: 'x', level: 'company', name: '2ος Λόχος' } },
    });
    await settle();
    expect(byText('button', 'Άλλαξε τις κάρτες')).toBeUndefined();
    expect(host!.querySelector('[data-card="a"]')).not.toBeNull();
  });
});
