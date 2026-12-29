// @vitest-environment jsdom
// The page «Αναλύσεις» as the user sees it, on the real engine: the first view, the numbers, the two side panels, the
// period, the view switch, the Excel and the failed, empty and read-only states.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runTable } from '../src/core/tableview';
import type { AnalysisSheet } from '../src/shared/ipc/analysis';
import type { AppState } from '../src/shared/domain';
import { TableviewScreen } from '../src/renderer/pages/tableview';
import { defOf } from '../src/renderer/pages/tableview/model/views';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { mockTableRun, mockTableWho } from '../src/renderer/shared/api/tableviewMock';
import { OrgCtx, ScopeCtx, StoreCtx, type OrgValue, type ScopeValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';
import { sampleView, withSamples } from './support/sample-views';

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
  await act(async () => new Promise((r) => setTimeout(r, 5)));
};
const $ = <T extends Element = HTMLElement>(sel: string) => document.body.querySelector<T>(sel);
const $$ = (sel: string) => [...document.body.querySelectorAll<HTMLElement>(sel)];
const text = (sel?: string) => (sel ? $(sel) : document.body)?.textContent ?? '';
const byText = (sel: string, t: string) => $$(sel).find((e) => e.textContent?.includes(t));
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    (el as HTMLElement).focus?.();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const key = async (k: string, el: Element = document.activeElement!) => {
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  });
  await flush();
};

interface Opts {
  state?: AppState;
  params?: Record<string, unknown>;
  readOnly?: boolean;
  /** The own office has the three fake companies of the mock below it. */
  offices?: boolean;
  fail?: () => boolean;
  /** Filled with the offices the page asked for. */
  scopes?: string[];
}
async function show(o: Opts = {}) {
  const state = o.state ?? fakeState(20);
  // the app has no view of its own: the page opens on the sample views, kept as views of the user
  withSamples(state, o.offices);
  const sheets: { title: string; list: AnalysisSheet[]; date: string }[] = [];
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) =>
      o.fail?.() ? { ok: false, error: 'Χάλασε' } : mockTableRun(state, s, def, when),
    tableWho: (s: never, def: never, row: string, col: string, when: never) =>
      mockTableWho(state, s, def, row, col, when),
    exportAnalysis: async (title: string, list: AnalysisSheet[], date: string) => {
      sheets.push({ title, list, date });
      return { ok: true, file: '/x/a.xlsx' };
    },
  };
  const store = { state, today: TODAY, tomorrow: '2026-12-23', audit: [], run: async () => state };
  const scope: ScopeValue = {
    office: o.readOnly ? ({ id: 'o1', name: 'Άλλο' } as never) : null,
    all: null,
    loading: false,
    setScope() {},
    notice: null,
    closeNotice() {},
  };
  // the office below of the mock: the same fake data
  if (o.readOnly) {
    const api = (window as unknown as { api: Record<string, unknown> }).api;
    api.tableRun = (s: string, def: never, when: never) => {
      o.scopes?.push(s);
      return mockTableRun(state, 'own' as never, def, when);
    };
    api.tableWho = (_s: never, def: never, row: string, col: string, when: never) =>
      mockTableWho(state, 'own' as never, def, row, col, when);
  }
  const read = await mockApi().orgRead();
  const org = o.offices && 'org' in read ? read.org : null;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      React.createElement(
        StoreCtx.Provider,
        { value: store as never },
        React.createElement(
          ScopeCtx.Provider,
          { value: scope },
          React.createElement(
            ToastProvider,
            null,
            React.createElement(
              OrgCtx.Provider,
              { value: { org } as OrgValue },
              React.createElement(StatefulNav, { start: o.params }, React.createElement(TableviewScreen)),
            ),
          ),
        ),
      ),
    );
  });
  await flush();
  return { state, sheets };
}

/** The answer the screen should show for a view. */
function expected(state: AppState, id: string) {
  const now = new Date();
  const r = runTable(state, defOf(sampleView(id), undefined), {
    today: TODAY,
    now: now.getHours() * 60 + now.getMinutes(),
  });
  if (!r.ok) throw new Error(r.error);
  return r;
}

describe('the first view', () => {
  it('opens on the month, day by day, with the numbers of the answer', async () => {
    const { state } = await show();
    const a = expected(state, 'month-days');
    expect(text('h1')).toContain('Ο μήνας μέρα με τη μέρα');
    expect(text('.tv__asof')).toContain('Στοιχεία ως Τρί 22/12/2026');
    expect($$('tbody tr[data-key]')).toHaveLength(31);
    const today = $('.tv__r--today')!;
    expect(today.textContent).toContain('σήμερα');
    const shown = [...today.querySelectorAll('.tv__c')].map((c) => c.textContent);
    expect(shown[0]).toBe(String(a.rows.find((r) => r.key === TODAY)!.cells[0]));
    expect(text('.tv__dock')).toContain('31 μέρες');
    expect(text('.tv__say').length).toBeGreaterThan(10);
  });
  it('an unknown view id in the route is the first view', async () => {
    await show({ params: { tvw: 'nope' } });
    expect(text('h1')).toContain('Ο μήνας μέρα με τη μέρα');
  });
});

describe('a number', () => {
  it('opens the list with the same count; Esc closes and gives the focus back', async () => {
    await show();
    const number = $('.tv__r--today .tv__num')!;
    await press(number);
    expect(text('.tv__panel h2')).toBe('Τρί 22/12 · Παρόντες · ' + number.textContent);
    expect($$('.tv__who tbody tr')).toHaveLength(Number(number.textContent));
    expect($('.tv__who tbody button')).toBeTruthy();
    await key('Escape', $('.tv__panel')!);
    await flush();
    expect($('.tv__panel')).toBeNull();
    expect(document.activeElement).toBe(number);
  });
  it('brings the pressed number into view when the panel opens', async () => {
    const seen: [Element, unknown][] = [];
    const was = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = function (this: Element, o?: unknown) {
      seen.push([this, o]);
    };
    try {
      await show();
      const number = $('.tv__r--today .tv__num')!;
      await press(number);
      expect(seen.at(-1)).toEqual([number, { block: 'nearest', inline: 'nearest' }]);
    } finally {
      HTMLElement.prototype.scrollIntoView = was;
    }
  });
  it('in a view of an office below the names are plain text', async () => {
    await show({ readOnly: true });
    await press($('.tv__r--today .tv__num'));
    expect($$('.tv__who tbody tr').length).toBeGreaterThan(0);
    expect($('.tv__who button')).toBeNull();
  });
});

describe('«Όλη η Μονάδα σήμερα» from the own office', () => {
  it('has a row for the own office and each office below, and a name there does not open a card', async () => {
    await show({ offices: true, params: { tvw: 'unit-today' } });
    expect($$('tbody tr[data-key]').map((r) => r.querySelector('.tv__rh')?.textContent)).toEqual([
      'Μονάδα Δοκιμής',
      '1ος Λόχος',
      'Λόχος Διοίκησης και Υποστήριξης',
      '3ος Λόχος',
    ]);
    await press($('tbody .tv__num'));
    expect($$('.tv__who tbody tr').length).toBeGreaterThan(0);
    expect($('.tv__who button')).toBeNull();
  });
  it('shows also when the own office has no soldiers', async () => {
    await show({ offices: true, state: fakeState(0), params: { tvw: 'unit-today' } });
    expect($$('tbody tr[data-key]')).toHaveLength(3);
  });
  it('asks only that office in the view of one office below', async () => {
    const scopes: string[] = [];
    await show({ offices: true, readOnly: true, params: { tvw: 'unit-today' }, scopes });
    expect(scopes.length).toBeGreaterThan(0);
    expect(scopes).not.toContain('ALL');
  });
});

describe('a heading', () => {
  it('says what the column means, with the example of «Ελεύθεροι»', async () => {
    await show();
    await press(byText('.tv__headbtn', 'Ελεύθεροι'));
    await press(byText('.tv__mi', 'Τι σημαίνει'));
    expect(text('.tv__panel h2')).toBe('Ελεύθεροι');
    expect(text('.tv__panel')).toContain('Πώς μετριέται');
    expect(text('.tv__example')).toContain('20 − 0 = 20');
    await press(byText('.tv__panel button', 'Ποιοι είναι οι 20'));
    expect(text('.tv__panel h2')).toBe('Τρί 22/12 · Ελεύθεροι · 20');
  });
});

describe('the period', () => {
  it('a chip changes the days of the table and the button', async () => {
    await show();
    await press($('.tv__tool[data-tool="period"]'));
    await press(byText('.tv__panel button', 'Επόμενες 7 μέρες'));
    expect($$('tbody tr[data-key]')).toHaveLength(7);
    expect(text('.tv__tool[data-tool="period"]')).toContain('Επόμενες 7 μέρες');
  });
});

describe('the view switch', () => {
  it('works from the keyboard: arrows, Enter, Esc', async () => {
    await show();
    await press($('.tv__view'));
    expect(document.activeElement).toBe($('.tv__find'));
    expect($('[aria-current="true"]')?.textContent).toContain('ανοίγει πρώτη');
    await key('ArrowDown');
    await key('ArrowDown');
    const second = document.activeElement as HTMLElement;
    expect(second.textContent).toContain('Σήμερα ανά θάλαμο');
    await press(second);
    expect(text('h1')).toContain('Σήμερα ανά θάλαμο');
    expect($('.tv__switch')).toBeNull();
    await press($('.tv__view'));
    await key('Escape');
    expect($('.tv__switch')).toBeNull();
  });
  it('Ctrl+K opens it once, by the route', async () => {
    await show({ params: { tvs: '1' } });
    expect($('.tv__switch')).toBeTruthy();
  });
  it('the turned view has the columns as lines', async () => {
    await show({ params: { tvw: 'gaps' } });
    expect($$('.tv__t--turned tbody tr[data-key]')).toHaveLength(5);
  });
});

describe('the Excel', () => {
  it('writes the sheet of the table on the screen', async () => {
    const { sheets } = await show({ params: { tvw: 'month-duty-rooms' } });
    await press(byText('button', 'Αποθήκευση σε Excel'));
    expect(sheets).toHaveLength(1);
    const [sheet] = sheets[0].list;
    expect(sheets[0].date).toBe(TODAY);
    const heads = $$('.tv__heads th').map((h) => h.textContent);
    expect(sheet.heads).toEqual(heads);
    expect(sheet.rows).toHaveLength($$('tbody tr[data-key]').length);
  });
});

describe('the states', () => {
  it('a failed question says so and asks again', async () => {
    let fail = true;
    await show({ fail: () => fail });
    expect(text('[role="alert"]')).toContain('Ο πίνακας δεν ανανεώθηκε.');
    fail = false;
    await press(byText('button', 'Ξαναδοκίμασε'));
    expect($('[role="alert"]')).toBeNull();
    expect($$('tbody tr[data-key]')).toHaveLength(31);
  });
  it('a unit with no soldiers', async () => {
    await show({ state: fakeState(0) });
    expect(text()).toContain('Δεν υπάρχει ακόμα κανένας στρατιώτης');
    expect(byText('button', 'Φέρε τους στρατιώτες από Excel…')).toBeTruthy();
    expect($('table')).toBeNull();
  });
  it('a read-only office with no soldiers has no button', async () => {
    await show({ state: fakeState(0), readOnly: true });
    expect(byText('button', 'Φέρε τους στρατιώτες')).toBeUndefined();
  });
});
