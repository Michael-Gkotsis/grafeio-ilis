// @vitest-environment jsdom
// «Αναλύσεις» L25.12b: the strip of small tiles on «Δείκτες»: the default row, the editor (ONE setTile), the press that
// shows the people grouped by reason, and a read-only scope with no editing. The engine is behind a fake `analysisRun`.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query, Result } from '../src/core/analytics/types';
import type { TileDef } from '../src/core/analytics/defs';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { FIRST_PIC_MS } from '../src/renderer/pages/analyses/model/queue';
import { fakeState } from './fixtures';
import { cadreWorld } from './support/measure-who-world';
import { StatefulNav } from './support/stateful-nav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-10-15';
const state: AppState = fakeState(16);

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
  maxLive: number;
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
const settle = async () => {
  // the queue waits FIRST_PIC_MS once, then asks one question after another (each 1 ms in this fake)
  await act(async () => new Promise((r) => setTimeout(r, FIRST_PIC_MS + 20)));
  for (let i = 0; i < 30; i++) await act(async () => new Promise((r) => setTimeout(r, 15)));
  await flush();
};
async function show(
  opts: {
    scope?: Partial<ScopeValue>;
    start?: Record<string, unknown>;
    state?: AppState;
    answer?: (q: Query) => Result | null;
  } = {},
): Promise<Wire> {
  const wire: Wire = { asked: [], runs: [], maxLive: 0 };
  let live = 0;
  const st = opts.state ?? state;
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (scope: string, q: Query) => {
      wire.asked.push({ scope, q });
      live += 1;
      wire.maxLive = Math.max(wire.maxLive, live);
      await new Promise((r) => setTimeout(r, 1));
      live -= 1;
      const own = opts.answer?.(q);
      return (own ?? runQuery(st, q)) as Result;
    },
  };
  const store = {
    state: st,
    today: TODAY,
    tomorrow: '2026-10-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async (c: Command) => {
      wire.runs.push(c);
      return st;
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
            { start: opts.start },
            React.createElement(ToastProvider, null, React.createElement(AnalysesScreen)),
          ),
        ),
      ),
    );
  });
  await flush();
  return wire;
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
const tiles = () => [...(host?.querySelectorAll('.an__tile') ?? [])];
const typeInto = async (el: Element | null, value: string) => {
  const input = el as HTMLInputElement;
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flush();
};
const setTiles = (c: Command | undefined) => c as Extract<Command, { t: 'setTile' }>;
const own = (over: Partial<TileDef> = {}): TileDef => ({
  id: 't1',
  kind: 'tile',
  measure: 'cat:exits',
  colour: 'dark',
  under: ['change'],
  press: 'people',
  where: ['analyses'],
  order: 1,
  ...over,
});

describe('the strip of tiles', () => {
  it('shows the four default tiles with «…» first, titles in capitals; the numbers come in the one-at-a-time queue', async () => {
    const wire = await show();
    expect(tiles().map((t) => t.querySelector('.an__tile-l')?.textContent)).toEqual([
      'ΔΥΝΑΜΗ (ΜΕ ΣΤΕΛΕΧΗ)',
      'ΔΙΑΘΕΣΙΜΟΙ (ΜΕ ΣΤΕΛΕΧΗ)',
      'ΚΩΛΥΟΜΕΝΟΙ (ΜΕ ΣΤΕΛΕΧΗ)',
      'ΑΠΟΝΤΕΣ (ΜΕ ΣΤΕΛΕΧΗ)',
    ]);
    expect(tiles()[0].textContent).toContain('…');
    expect(wire.asked).toHaveLength(0);
    await settle();
    expect(wire.maxLive).toBe(1);
    expect(tiles().some((t) => t.textContent?.includes('…'))).toBe(false);
    expect(tiles()[0].className).toContain('an__tile--dark');
    expect(tiles()[3].className).toContain('an__tile--bad');
    // the tiles are asked before the cards
    expect(wire.asked[0].q.range.from).toBe('2026-09-16');
  });
  it('a press on a tile of the page kind opens the page of its measure', async () => {
    await show({ state: { ...state, anaDefs: [own({ measure: 'cat:absent', press: 'measure' })] } });
    await press(tiles()[0]);
    expect(host?.querySelector('h1')?.textContent).toContain('Απόντες');
  });

  it('a press on the default «ΑΠΟΝΤΕΣ» tile lists its people (L25.12c)', async () => {
    await show();
    await press(tiles()[3]);
    const panel = host?.querySelector('.an__tpanels')?.textContent ?? '';
    expect(panel).toMatch(/σήμερα/);
    expect(panel).not.toContain('δεν έχει άτομα');
  });
});

describe('the editor', () => {
  it('«+ Πλακίδιο» saves the default row and the new tile with ONE setTile', async () => {
    const wire = await show();
    await press(byText('button', '+ Πλακίδιο'));
    expect(host?.textContent).toContain('Νέο πλακίδιο');
    await typeInto(host?.querySelector('#tile-title') ?? null, 'Οι δικοί μου');
    await press(byText('.an__tcolour', 'Κόκκινο'));
    await press(byText('button', 'Αποθήκευση'));
    expect(wire.runs).toHaveLength(1);
    const cmd = setTiles(wire.runs[0]);
    expect(cmd.t).toBe('setTile');
    expect(cmd.tiles).toHaveLength(5);
    expect(cmd.tiles.slice(0, 4).map((t) => t.measure)).toEqual(['cat:total', 'cat:avail', 'cat:kol', 'cat:absent']);
    expect(cmd.tiles[4]).toMatchObject({ title: 'Οι δικοί μου', colour: 'bad', under: ['change'], press: 'measure' });
    expect(host?.querySelector('.an__ted')).toBeNull();
  });
  it('the pencil of a tile opens its editor; «Με όριο» without a number is refused, with a number it is saved', async () => {
    const wire = await show();
    await press(host?.querySelector('[aria-label="Άλλαξε το πλακίδιο ΑΠΟΝΤΕΣ (ΜΕ ΣΤΕΛΕΧΗ)"]'));
    expect(host?.textContent).toContain('Το πλακίδιο «ΑΠΟΝΤΕΣ (ΜΕ ΣΤΕΛΕΧΗ)»');
    await press(byText('.an__tcolour', 'Με όριο'));
    await press(byText('button', 'Αποθήκευση'));
    expect(wire.runs).toHaveLength(0);
    expect(host?.querySelector('[role="alert"]')?.textContent).toContain('Γράψε το όριο');
    await typeInto(host?.querySelector('[aria-label="Όριο του πλακιδίου"]') ?? null, '20');
    await press(byText('button', 'Αποθήκευση'));
    const cmd = setTiles(wire.runs[0]);
    expect(wire.runs).toHaveLength(1);
    expect(cmd.tiles).toHaveLength(4);
    expect(cmd.tiles[3]).toMatchObject({ measure: 'cat:absent', colour: 'limit', limit: { value: 20, side: 'max' } });
  });
  it('«Σβήσε το πλακίδιο» and the arrows are ONE setTile each; «Άκυρο» writes nothing', async () => {
    const wire = await show();
    await press(host?.querySelector('[aria-label="Άλλαξε το πλακίδιο ΚΩΛΥΟΜΕΝΟΙ (ΜΕ ΣΤΕΛΕΧΗ)"]'));
    await press(host?.querySelector('[aria-label="Μετακίνηση αριστερά"]'));
    expect(
      setTiles(wire.runs[0])
        .tiles.map((t) => t.measure)
        .slice(0, 3),
    ).toEqual(['cat:total', 'cat:kol', 'cat:avail']);
    await press(byText('button', 'Σβήσε το πλακίδιο'));
    expect(wire.runs).toHaveLength(2);
    expect(setTiles(wire.runs[1]).tiles.map((t) => t.measure)).toEqual(['cat:total', 'cat:avail', 'cat:absent']);
    await press(host?.querySelector('[aria-label="Άλλαξε το πλακίδιο ΔΥΝΑΜΗ (ΜΕ ΣΤΕΛΕΧΗ)"]'));
    await press(byText('button', 'Άκυρο'));
    expect(wire.runs).toHaveLength(2);
    expect(host?.querySelector('.an__ted')).toBeNull();
  });
});

describe('the press that shows the people', () => {
  const people = fakeState(16).people.slice(0, 3);
  const keys = people.map((p) => 'p:' + p.id);
  const exitsTable = (q: Query): Result | null =>
    q.source !== 'exits'
      ? null
      : ({
          ok: true,
          cols: [
            { key: 'a', label: 'κανονική' },
            { key: 'b', label: 'ΔΝ' },
          ],
          rows: [{ key: TODAY, label: TODAY }],
          cells: [[2, 1]],
          ids: [[[], []]],
          who: [[[keys[0], keys[1]], [keys[2]]]],
          rowTotals: [3],
          colTotals: [2, 1],
          total: 3,
          missing: [],
        } as unknown as Result);
  it('opens a panel with the people of today grouped by reason, with their count', async () => {
    const st: AppState = { ...state, anaDefs: [own()] };
    await show({ state: st, answer: exitsTable });
    await settle();
    await press(tiles()[0]);
    await settle();
    const panel = host?.querySelector('.an__press');
    expect(host?.textContent).toContain('Πάτημα στο «ΕΞΟΔΟΙ»');
    expect(host?.textContent).toContain('3 άτομα σήμερα');
    expect([...(panel?.querySelectorAll('.an__pgroup-head') ?? [])].map((h) => h.textContent)).toEqual([
      'ΚΑΝΟΝΙΚΗ2',
      'ΔΝ1',
    ]);
    expect(panel?.querySelectorAll('li')).toHaveLength(3);
    await press(byText('button', 'Κλείσε'));
    expect(host?.querySelector('.an__press')).toBeNull();
  });
  it('a period measure lists its people with the days of the tile (cadre absences, Michael 17/12)', async () => {
    const st: AppState = { ...cadreWorld(), anaDefs: [own({ measure: 'cat:cadre-away' })] };
    const wire = await show({ state: st });
    await settle();
    await press(tiles()[0]);
    await settle();
    const ask = wire.asked.find((a) => a.q.source === 'cadreAbs' && a.q.by?.[0]?.field === 'kind');
    expect(ask?.q.range).toEqual({ from: '2026-10-01', to: TODAY });
    expect(host?.textContent).toContain('Πάτημα στο «ΣΤΕΛΕΧΗ ΑΠΟΝΤΕΣ» · από 01/10 ως 15/10');
    expect(host?.textContent).toContain('2 άτομα');
    expect([...(host?.querySelectorAll('.an__pgroup-head') ?? [])].map((h) => h.textContent)).toEqual([
      'ΕΛΕΥΘΕΡΟΣ ΥΠΗΡΕΣΙΑΣ1',
      'ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ1',
    ]);
  });
  it('a period measure with no person behind its rows says so and offers «Άνοιξε τον δείκτη»', async () => {
    const st: AppState = { ...state, anaDefs: [own({ measure: 'cat:papers' })] };
    const papers = (q: Query): Result | null =>
      q.source !== 'papers'
        ? null
        : ({
            ok: true,
            cols: [{ key: 'a', label: 'a' }],
            rows: [{ key: 'all', label: 'all' }],
            cells: [[3]],
            ids: [[[]]],
            who: [[[]]],
            rowTotals: [3],
            colTotals: [3],
            total: 3,
            missing: [],
          } as unknown as Result);
    await show({ state: st, answer: papers });
    await settle();
    await press(tiles()[0]);
    await settle();
    expect(host?.textContent).toContain('Αυτός ο δείκτης δεν έχει άτομα');
    await press(byText('button', 'Άνοιξε τον δείκτη'));
    expect(host?.querySelector('h1')?.textContent).toContain('Χαρτιά');
  });
});

describe('a read-only scope', () => {
  it('shows the tiles with their values but has no «+ Πλακίδιο» and no pencil', async () => {
    await show({ scope: { office: { id: 'a', level: 'company', name: '2ος Λόχος' } } });
    await settle();
    expect(tiles()).toHaveLength(4);
    expect(byText('button', '+ Πλακίδιο')).toBeUndefined();
    expect(host?.querySelector('.an__tile-edit')).toBeNull();
  });
  it('«Όλη η Μονάδα» is read only too', async () => {
    await show({ scope: { all: [] } });
    expect(tiles()).toHaveLength(4);
    expect(byText('button', '+ Πλακίδιο')).toBeUndefined();
  });
});
