// @vitest-environment jsdom
// L25.8a «Βάλ' το σε έντυπο…» on the screens: the button of the people table and of the table view of an answer, the question, ONE
// saved change (one undo) for a new form and for a saved form, the form page opening on it, «Άνοιξε στις Αναλύσεις», and the panel
// of the form page.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { rangeFor } from '../src/core/analytics/anaPer';
import { anaOfPeople, readAna, type AnaTable } from '../src/core/analytics/anaTable';
import { defaultPeople } from '../src/core/analytics/peopleDef';
import { runQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { NavCtx, ScopeCtx, StoreCtx, type Nav, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { AnalysesScreen } from '../src/renderer/pages/analyses';
import { PEOPLE_WAIT_MS } from '../src/renderer/pages/analyses/model/usePeopleTable';
import { AnaPanel } from '../src/renderer/pages/reports/ui/build/AnaPanel';
import { anaName, anaWhat, dropAna, withAnaPer } from '../src/renderer/pages/reports/model/anaWords';
import { tabName } from '../src/renderer/pages/reports/model/pageTables';
import { skipText } from '../src/renderer/features/ana-to-form';
import { anaAdd, anaNewForm } from '../src/core/reports/anaForm';
import { world } from './support/analyses-people-world';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-15';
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
const settle = async () => {
  await act(async () => new Promise((r) => setTimeout(r, PEOPLE_WAIT_MS + 60)));
  await flush();
};
const text = () => document.body.textContent ?? '';
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const byText = (sel: string, t: string) =>
  [...document.body.querySelectorAll(sel)].find((e) => e.textContent?.includes(t));

interface Wire {
  cmds: Command[];
  went: { view: string; params?: Record<string, unknown> }[];
  builds: { file?: string; kind: string; more: number }[];
  params: () => Record<string, unknown>;
}
const BUILT = {
  title: 'Α',
  head: true,
  date: true,
  sig: 'none' as const,
  land: false,
  sz: 11 as const,
  fill: 'gray' as const,
  cols: [{ f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 'auto' as const }],
};
const own = (state: AppState) => {
  state.settings.reportTpls = [
    { id: 't1', name: 'Δική μου', file: 't1.xlsx', built: BUILT },
    { id: 't2', name: 'Αρχείο', file: 't2.xlsx' },
  ];
  state.settings.reports = [
    {
      id: 'f1',
      name: 'Η λίστα μου',
      tpl: 't1',
      kind: 'people',
      sheet: 'ΚΑΤΑΣΤΑΣΗ',
      head: 3,
      cols: [{ c: 1, f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ' }],
      cells: [],
      pick: { from: 'all', mode: 'all' },
      sort: 'name',
      day: 'today',
      out: 'file',
    },
    {
      id: 'f2',
      name: 'Το δικό σου αρχείο',
      tpl: 't2',
      kind: 'people',
      sheet: 'S',
      head: 1,
      cols: [],
      cells: [],
      pick: { from: 'all', mode: 'all' },
      sort: 'name',
      day: 'today',
      out: 'file',
    },
  ];
};

async function show(
  start: Record<string, unknown> = {},
  withForms = false,
  more: 'shared' | 'office' | '' = '',
): Promise<Wire> {
  const state: AppState = world(5);
  if (withForms) own(state);
  if (more === 'shared') state.settings.reports!.push({ ...state.settings.reports![0], id: 'f3', name: 'Η δεύτερη' });
  state.analyses = [
    {
      id: 'a1',
      name: 'Μέρες άδειας ανά θάλαμο',
      query: {
        source: 'status',
        range: { from: '2026-12-01', to: '2026-12-15' },
        filters: [{ op: 'is', field: 'cat', value: 'Άδειες' }],
        by: [{ field: 'room' }],
        measure: { kind: 'sum', field: 'days' },
      },
      chart: 'table',
      made: '2026-12-01',
    },
  ];
  let params = start;
  const wire: Wire = { cmds: [], went: [], builds: [], params: () => params };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (_s: string, q: Query) => runQuery(state, q),
    repBuild: async (
      o: { cols: { h: string }[]; more?: { id: string; cols: { h: string }[] }[] },
      kind: string,
      file?: string,
    ) => {
      wire.builds.push({ file, kind, more: (o.more || []).length });
      return {
        ok: true,
        file: file || 'new.xlsx',
        mtime: 5,
        sheet: 'ΚΑΤΑΣΤΑΣΗ',
        head: 3,
        cols: o.cols.map((c, i) => ({ c: i + 1, f: 'col', h: c.h })),
        cells: [],
        more: (o.more || []).map((t, k) => ({
          id: t.id,
          head: 6 + k * 4,
          cols: t.cols.map((c, i) => ({ c: i + 1, f: 'col', h: c.h })),
        })),
      };
    },
  };
  const store = {
    state,
    today: TODAY,
    tomorrow: '2026-12-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async (c: Command) => {
      wire.cmds.push(c);
      return state;
    },
    undoMark: () => ({ label: '', fn() {} }),
  };
  const scope: ScopeValue = {
    office: more === 'office' ? ({ id: 'o1', name: 'Άλλο' } as never) : null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const Nav = ({ children }: { children?: React.ReactNode }) => {
    const [p, setP] = React.useState<Record<string, unknown>>(start);
    params = p;
    const nav: Nav = {
      view: 'analyses',
      params: p,
      go: (view, ps) => void wire.went.push({ view, params: ps }),
      set: (x) => setP((o) => Object.fromEntries(Object.entries({ ...o, ...x }).filter(([, v]) => v !== undefined))),
      declare: () => undefined,
      note: () => undefined,
      openPerson: () => undefined,
      openCadre: () => undefined,
      guard: (go) => go(),
      setDirty: () => undefined,
    };
    return React.createElement(NavCtx.Provider, { value: nav }, children);
  };
  await act(async () => {
    root?.render(
      React.createElement(
        ScopeCtx.Provider,
        { value: scope },
        React.createElement(
          StoreCtx.Provider,
          { value: store as never },
          React.createElement(Nav, null, React.createElement(ToastProvider, null, React.createElement(AnalysesScreen))),
        ),
      ),
    );
  });
  await flush();
  return wire;
}
const openPeople = async () => {
  await press(byText('button', 'Νέα ερώτηση…'));
  await press(host?.querySelector('[data-kind="who"]'));
  await settle();
};
const setting = (w: Wire) => {
  const c = w.cmds.find((x) => x.t === 'setSettings') as Extract<Command, { t: 'setSettings' }>;
  return c.settings;
};

describe("«Βάλ' το σε έντυπο…» from the people table", () => {
  it('a new form: ONE saved change, the table kept as a plain copy, then the form page opens on it', async () => {
    const w = await show({}, true);
    await openPeople();
    await press(byText('button', "Βάλ' το σε έντυπο…"));
    expect(text()).toContain('Πού θα μπει');
    expect(text()).toContain('Σε νέο έντυπο');
    expect(text()).toContain('Στο έντυπο «Η λίστα μου»');
    expect(text()).not.toContain('Στο έντυπο «Το δικό σου αρχείο»');
    // why a form on the user's own file is not offered
    expect(text()).toContain(
      'Ένα έντυπο πάνω σε δικό σου αρχείο Excel δεν φαίνεται εδώ: η εφαρμογή δεν αλλάζει το αρχείο σου.',
    );
    expect(text()).toContain('Για ποιες μέρες στο χαρτί');
    await press(byText('button', "Βάλ' το στο έντυπο"));
    expect(w.cmds).toHaveLength(1);
    const s = setting(w);
    expect(s.reports).toHaveLength(3);
    const made = s.reports![2];
    expect(made.kind).toBe('blank');
    expect(readAna(made.ana)).toEqual(made.ana);
    expect(made.ana?.per).toBe('month'); // the page showed «Αυτός ο μήνας»
    expect(s.reportTpls).toHaveLength(3);
    expect(s.reportTpls![2].built?.cols.map((c) => c.h)).toEqual(['Βαθμός και όνομα', 'Θάλαμος', 'Υπηρεσίες (πλήθος)']);
    expect(w.went).toEqual([{ view: 'reports', params: { repForm: { id: made.id }, repTab: 'ready' } }]);
  });
  it('a saved form: one more table below the others, its template is built again in the same file', async () => {
    const w = await show({}, true);
    await openPeople();
    await press(byText('button', "Βάλ' το σε έντυπο…"));
    await press(document.querySelector('input[name="a2f-to"][type="radio"]:not(:checked)'));
    await press(byText('button', "Βάλ' το στο έντυπο"));
    expect(w.cmds).toHaveLength(1);
    expect(w.builds).toEqual([{ file: 't1.xlsx', kind: 'people', more: 1 }]);
    const s = setting(w);
    const f = s.reports!.find((r) => r.id === 'f1')!;
    expect(f.more).toHaveLength(1);
    expect(f.more![0].kind).toBe('blank');
    expect(f.more![0].ana?.what.t).toBe('people');
    expect(s.reportTpls!.find((t) => t.id === 't1')?.built?.more).toHaveLength(1);
    expect(s.reports!.find((r) => r.id === 'f2')).toEqual(w.cmds.length ? s.reports![1] : undefined); // the other forms are not touched
    expect(w.went[0].params).toEqual({ repForm: { id: 'f1' }, repTab: 'ready' });
  });
  it('a template that another form shares is not changed: the form gets a file of its own', async () => {
    const w = await show({}, true, 'shared');
    await openPeople();
    await press(byText('button', "Βάλ' το σε έντυπο…"));
    await press(document.querySelector('input[name="a2f-to"][type="radio"]:not(:checked)'));
    await press(byText('button', "Βάλ' το στο έντυπο"));
    expect(w.builds).toEqual([{ file: undefined, kind: 'people', more: 1 }]);
    const s = setting(w);
    const f1 = s.reports!.find((r) => r.id === 'f1')!;
    expect(f1.tpl).not.toBe('t1');
    expect(s.reportTpls!.find((t) => t.id === 't1')?.built?.more).toBeUndefined();
    expect(s.reports!.find((r) => r.id === 'f3')?.tpl).toBe('t1');
  });
  it('the button is inside <Writable>: not in another office', async () => {
    await show({}, true, 'office');
    await openPeople();
    expect(byText('button', "Βάλ' το σε έντυπο…")).toBeUndefined();
    expect(byText('button', 'Αποθήκευση σε Excel')).toBeTruthy();
  });
});

describe('the table view of an answer', () => {
  it('shows the button; a bar chart does not', async () => {
    await show({}, false);
    await press(byText('button', 'Νέα ερώτηση…'));
    await press(document.querySelector('.an__qrow'));
    expect(byText('button', "Βάλ' το σε έντυπο…")).toBeTruthy();
    await press(byText('.an__answer-bar button', 'Στήλες'));
    expect(byText('.an__dock button', "Βάλ' το σε έντυπο…")).toBeUndefined();
  });
});

describe('«Άνοιξε στις Αναλύσεις»', () => {
  it('the people table opens with the days of its period seen from today, and the param goes', async () => {
    const a = anaOfPeople(defaultPeople('people', rangeFor('week', TODAY)), 'Πίνακας ατόμων', TODAY);
    const w = await show({ anaOpen: { ...a, per: 'days30' } });
    await settle();
    expect(document.querySelector('h1')?.textContent).toBe('Πίνακας ατόμων');
    expect(text()).toContain('από 16/11/2026 ως 15/12/2026');
    expect(w.params()).not.toHaveProperty('anaOpen');
  });
  it('a table that cannot be read is ignored', async () => {
    const w = await show({ anaOpen: { v: 1, per: 'nope' } });
    expect(document.querySelector('h1')?.textContent).not.toBe('Πίνακας ατόμων');
    expect(w.params()).not.toHaveProperty('anaOpen');
  });
});

describe('the form page', () => {
  const a: AnaTable = anaOfPeople(defaultPeople('people', rangeFor('month', TODAY)), 'Πίνακας ατόμων', TODAY);
  it('the panel says where the table came from, changes the days, and goes back to the analysis', async () => {
    const went: unknown[] = [];
    const pers: string[] = [];
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const nav = {
      view: 'reports',
      params: {},
      go: (v: string, p?: unknown) => went.push([v, p]),
      set() {},
      declare() {},
      note() {},
      openPerson() {},
      openCadre() {},
      guard: (g: () => void) => g(),
      setDirty() {},
    } as unknown as Nav;
    await act(async () => {
      root?.render(
        React.createElement(
          NavCtx.Provider,
          { value: nav },
          React.createElement(AnaPanel, { ana: a, setPer: (p) => pers.push(p) }),
        ),
      );
    });
    expect(text()).toContain('Από ανάλυση: Πίνακας ατόμων');
    expect(text()).toContain('Πίνακας ατόμων με 3 στήλες.');
    const sel = document.querySelector('#repana-per');
    expect(sel?.textContent).toContain('Ο μήνας ως τη μέρα του εντύπου');
    await press(sel);
    await press([...document.querySelectorAll('[role="option"]')].find((o) => o.textContent?.includes('εβδομάδα')));
    expect(pers).toEqual(['week']);
    await press(byText('button', 'Άνοιξε στις Αναλύσεις'));
    expect(went).toEqual([['analyses', { anaOpen: a }]]);
  });
  it('the words and the small changes of a form with such a table', () => {
    const r = anaNewForm(a, 'x');
    expect(tabName({ r, mode: 'build', build: null }, 0)).toBe('Από ανάλυση: Πίνακας ατόμων');
    expect(anaName({ ...a, name: '' })).toBe('Από ανάλυση: Πίνακας');
    expect(anaWhat(a)).toBe('Πίνακας ατόμων με 3 στήλες.');
    expect(withAnaPer(r, '', 'day').ana?.per).toBe('day');
    expect(withAnaPer(r, '', 'day').ana?.what).toEqual(a.what);
    expect(dropAna(r, '').ana).toBeUndefined();
    const { form } = anaAdd({ ...r, ana: undefined, kind: 'people' }, BUILT, a, ['A', 'B'], 'm1');
    expect(withAnaPer(form, 'm1', 'year').more?.[0].ana?.per).toBe('year');
    expect(dropAna(form, 'm1').more?.[0]).not.toHaveProperty('ana');
    expect(tabName({ r: form, mode: 'build', build: null }, 1)).toBe('Από ανάλυση: Πίνακας ατόμων');
  });
  it('the sentence about forms that are not offered', () => {
    expect(skipText({ onFile: 0, other: 0 })).toBe('');
    expect(skipText({ onFile: 2, other: 0 })).toBe(
      '2 έντυπα πάνω σε δικό σου αρχείο Excel δεν φαίνονται εδώ: η εφαρμογή δεν αλλάζει το αρχείο σου.',
    );
    expect(skipText({ onFile: 0, other: 1 })).toContain('Ένα έντυπο δεν παίρνει πίνακα');
  });
});
