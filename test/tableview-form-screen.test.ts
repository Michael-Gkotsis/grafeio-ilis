// @vitest-environment jsdom
// «Βάλ' το σε έντυπο…» of the table page: the dialog, the new form, a form that already exists, one command (one undo),
// why the button is closed, «Εκτύπωση», and the panel of the form page.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { anaOfPeople, anaOfTable } from '../src/core/analytics/anaTable';
import { rangeFor } from '../src/core/analytics/anaPer';
import { defaultPeople } from '../src/core/analytics/peopleDef';
import { anaNewForm } from '../src/core/reports/anaForm';
import type { TableDef } from '../src/core/tableview';
import type { Command } from '../src/shared/commands';
import type { AnalysisSheet } from '../src/shared/ipc/analysis';
import { TableviewScreen } from '../src/renderer/pages/tableview';
import { formClosed } from '../src/renderer/pages/tableview/model/toForm';
import { AnaPanel } from '../src/renderer/pages/reports/ui/build/AnaPanel';
import { anaWhat, withAnaChoice } from '../src/renderer/pages/reports/model/anaWords';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { RunDialog } from '../src/renderer/screens/reports';
import { checkRows, footText, stepQuestion, STEP, type FlowFacts } from '../src/renderer/pages/reports/model/flow';
import { StepKind } from '../src/renderer/pages/reports/ui/steps/StepKind';
import { mockTableRun } from '../src/renderer/shared/api/tableviewMock';
import { ScopeCtx, StoreCtx, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';
import { sampleViews, withSamples } from './support/sample-views';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-22';
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const flush = async () => {
  for (let i = 0; i < 3; i++) await act(async () => new Promise((r) => setTimeout(r, 10)));
};
const $ = <T extends Element = HTMLElement>(sel: string) => document.body.querySelector<T>(sel);
const $$ = (sel: string) => [...document.body.querySelectorAll<HTMLElement>(sel)];
const byText = (sel: string, t: string) => $$(sel).find((e) => e.textContent?.includes(t));
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    (el as HTMLElement).focus?.();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};

async function show(
  o: { state?: ReturnType<typeof fakeState>; params?: Record<string, unknown>; readOnly?: boolean } = {},
) {
  const state = withSamples(o.state ?? fakeState(20));
  const printed: { list: AnalysisSheet[]; print?: boolean }[] = [];
  const commands: Command[] = [];
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) =>
      mockTableRun(state, o.readOnly ? ('own' as never) : s, def, when),
    exportAnalysis: async (_t: string, list: AnalysisSheet[], _d: string, print?: boolean) => {
      printed.push({ list, print });
      return { ok: true, file: '/x/a.xlsx', warnings: [] };
    },
  };
  const store = {
    state,
    today: TODAY,
    tomorrow: '2026-12-23',
    audit: [],
    run: async (cmd: Command) => {
      commands.push(cmd);
      return state;
    },
  };
  const scope: ScopeValue = {
    office: o.readOnly ? ({ id: 'o1', name: 'Άλλο' } as never) : null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  };
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => {
    root!.render(
      React.createElement(
        StoreCtx.Provider,
        { value: store as never },
        React.createElement(
          ScopeCtx.Provider,
          { value: scope },
          React.createElement(
            ToastProvider,
            null,
            React.createElement(StatefulNav, { start: o.params }, React.createElement(TableviewScreen)),
          ),
        ),
      ),
    );
  });
  await flush();
  return { printed, commands, state };
}
const dock = (t: string) => byText('.tv__dock-btns button', t);
const openForm = async () => {
  await press(dock('Βάλ'));
  await flush();
};

describe('the dock of the table', () => {
  it('has the three buttons, and «Εκτύπωση» sends the sheet without the meanings', async () => {
    const x = await show();
    await press(dock('Εκτύπωση'));
    await press(dock('Αποθήκευση σε Excel'));
    expect(x.printed[0].print).toBe(true);
    expect(x.printed[0].list[0].meanings).toBeUndefined();
    expect(x.printed[1].print).toBeFalsy();
    expect(x.printed[1].list[0].meanings?.length).toBeGreaterThan(0);
  });

  it("closes «Βάλ' το σε έντυπο…» with a reason", () => {
    const view = { every: false } as never;
    const def: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.free'], period: { k: 'month' } };
    expect(formClosed({ scope: 'own', view }, { def })).toBe('');
    expect(formClosed({ scope: 'o1', view }, { def })).toContain('γραφείου σου');
    expect(formClosed({ scope: 'own', view: { every: true } as never }, { def })).toContain('γραφείου σου');
    expect(formClosed({ scope: 'own', view }, null)).not.toBe('');
    expect(formClosed({ scope: 'own', view }, { def: { ...def, turned: true } })).toContain('Γραμμές');
    expect(formClosed({ scope: 'own', view }, { def: { ...def, row: { by: 'office' }, turned: true } })).toBe('');
  });

  it('has no button to change anything while another office is shown', async () => {
    await show({ readOnly: true });
    expect(dock('Βάλ')).toBeUndefined();
    expect(dock('Αποθήκευση σε Excel')).toBeDefined();
  });
});

describe("«Βάλ' το σε έντυπο…»", () => {
  it('asks the days of a paper and makes a new form with ONE command', async () => {
    const x = await show();
    await openForm();
    expect($('.ui-dialog .a2f')).toBeTruthy();
    const sel = $('#a2f-per');
    expect(sel?.textContent).toContain('Ο μήνας του εντύπου');
    await press(byText('.ui-dialog button', "Βάλ' το στο έντυπο"));
    expect(x.commands).toHaveLength(1);
    const cmd = x.commands[0] as Extract<Command, { t: 'setSettings' }>;
    expect(cmd.t).toBe('setSettings');
    const reports = cmd.settings.reports!;
    expect(reports.at(-1)?.ana?.what.t).toBe('table');
    expect(cmd.settings.reportTpls).toBeTruthy();
  });

  it('puts the table in a form that exists, as a second table', async () => {
    const state = fakeState(20);
    const def = sampleViews(false)[0].def;
    const first = anaNewForm(anaOfTable(def, 'Α', state, TODAY), 'r1');
    const built = {
      title: 'x',
      cols: [],
      head: true,
      date: true,
      sig: 'list',
      land: false,
      sz: 11,
      fill: 'gray',
      nrows: 1,
    };
    state.settings = {
      ...state.settings,
      reports: [{ ...first, tpl: 't1', name: 'Το έντυπό μου' }],
      reportTpls: [{ id: 't1', name: 'x', file: 'x.xlsx', built, mtime: 1 }],
    } as never;
    const x = await show({ state });
    await openForm();
    await press(byText('.ui-dialog .a2f__row', 'Το έντυπό μου')!.querySelector('input'));
    await press(byText('.ui-dialog button', "Βάλ' το στο έντυπο"));
    expect(x.commands).toHaveLength(1);
    const cmd = x.commands[0] as Extract<Command, { t: 'setSettings' }>;
    expect(cmd.settings.reports?.[0].more?.[0].ana?.what.t).toBe('table');
  });
});

describe('the panel of the form page', () => {
  it('says what the table is and changes its days', async () => {
    const state = fakeState(20);
    const def = sampleViews(false).find((v) => v.id === 'month-duty-people')!.def;
    const ana = anaOfTable(def, 'Υπηρεσίες', state, TODAY);
    expect(anaWhat(ana)).toBe('Στρατιώτες, ' + (def.cols.length + 1) + ' στήλες.');
    const chosen: string[] = [];
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    await act(async () => {
      root!.render(React.createElement(AnaPanel, { ana, setPer: (v: string) => chosen.push(v) }));
    });
    await press($('#repana-per'));
    await press($$('[role="option"]').find((o) => o.textContent?.includes('3 μήνες')));
    expect(chosen).toEqual(['months3']);
    const next = withAnaChoice(anaNewForm(ana, 'r1'), '', 'months3').ana!;
    expect(next.what.t === 'table' && next.what.def.period).toEqual({ k: 'months3' });
  });
});

describe('a form whose table comes from «Αναλύσεις»', () => {
  const state = fakeState(20);
  const def = sampleViews(false).find((v) => v.id === 'month-duty-people')!.def;
  const forms = [
    anaNewForm(anaOfTable(def, 'Υπηρεσίες', state, TODAY), 'r1'),
    // the two older kinds of `ana` get the same words
    anaNewForm(anaOfPeople(defaultPeople('people', rangeFor('month', TODAY)), 'Π', TODAY), 'r2'),
  ];

  it('asks no number of lines and is not called «Κενός πίνακας»', () => {
    for (const r of forms) {
      const f = { r, mode: 'build', build: null, tinfo: [{ txt: 'Από ανάλυση: Π', cnt: 1 }] } as unknown as FlowFacts;
      expect(stepQuestion(STEP.pick, f).title).toBe('Πίνακας από τις «Αναλύσεις»');
      expect(footText(STEP.kind, f)).toBe('Διάλεξες: Πίνακας από τις «Αναλύσεις».');
      expect(checkRows({ ...f, name: 'x', sigN: 0 } as FlowFacts)[0].say).toBe('Πίνακας από τις «Αναλύσεις»');
      const two = { ...f, tab: { n: 2, kind: 'blank' as const, cols: 1, ana: true } };
      expect(stepQuestion(STEP.pick, two).title).toBe('Ο πίνακας 2 έρχεται από τις «Αναλύσεις»');
    }
  });

  it('the choice of the kind says so too, and the run window shows no list of empty lines', async () => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    const r = forms[0];
    const s = { ...state, settings: { ...state.settings, reports: [r] } };
    const store = { state: s, today: TODAY, tomorrow: '2026-12-23', audit: [], run: async () => s };
    const kind = React.createElement(StepKind, {
      kind: 'blank',
      ana: true,
      setKind() {},
      mode: 'build',
      tpl: null,
      build: null,
      counts: () => ({ people: 1, cadre: 1, duties: 1, status: 1, moves: 1 }) as never,
    });
    await act(async () => root!.render(React.createElement(StoreCtx.Provider, { value: store as never }, kind)));
    expect(byText('.repkind__tile--wide', 'Πίνακας από τις «Αναλύσεις»')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Κενός πίνακας');
    await act(async () => root!.unmount());
    root = createRoot(host);
    await act(async () =>
      root!.render(
        React.createElement(
          StoreCtx.Provider,
          { value: store as never },
          React.createElement(
            ToastProvider,
            null,
            React.createElement(RunDialog, { r, print: false, onClose() {}, onDone() {} }),
          ),
        ),
      ),
    );
    await flush();
    const text = document.body.textContent!;
    expect(text).toContain('Ο πίνακας γεμίζει από τις «Αναλύσεις»');
    expect(text).not.toContain('κενή θέση');
    expect($$('.repwho')).toHaveLength(0);
  });
});
