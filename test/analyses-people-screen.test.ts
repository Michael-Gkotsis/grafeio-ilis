// @vitest-environment jsdom
// L25.14b «Πίνακας ατόμων» on the screen: the card «Ποιοι…» opens it, the questions run ONE at a time on the real engine
// behind a fake `analysisRun`, a group of conditions (Ή) and a column are added with the pickers of the app, only the first
// rows of a group are drawn («Δείξε κι άλλα»), the Excel gets every person, and «Άνοιξε ως πίνακα ατόμων» of the list
// «Ποιοι είναι» opens the same people.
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
import { PEOPLE_WAIT_MS } from '../src/renderer/pages/analyses/model/usePeopleTable';
import { PEOPLE_ROWS } from '../src/renderer/pages/analyses/ui/PeopleGrid';
import { StatefulNav } from './support/stateful-nav';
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

interface Wire {
  asked: Query[];
  sheets: { title: string; rows: (string | number)[][]; heads: string[] }[];
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await act(async () => Promise.resolve());
};
/** The table waits `PEOPLE_WAIT_MS` after the last press, then asks one question at a time. */
const settle = async () => {
  await act(async () => new Promise((r) => setTimeout(r, PEOPLE_WAIT_MS + 60)));
  await flush();
};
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
const exact = (t: string) => [...document.body.querySelectorAll('button')].find((e) => e.textContent?.trim() === t);
const rowsOf = () => host!.querySelectorAll('.an__pt-r[data-person]');

/** The screen on the start page; `n` soldiers. */
async function show(n = 5, kept = false): Promise<Wire> {
  const state: AppState = world(n);
  if (kept)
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
  const wire: Wire = { asked: [], sheets: [] };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    analysisRun: async (_scope: string, q: Query) => {
      wire.asked.push(q);
      return runQuery(state, q);
    },
    exportAnalysis: async (title: string, parts: Wire['sheets']) => {
      wire.sheets.push(...parts.map((p) => ({ ...p, title })));
      return { ok: true, file: 'C:\\x\\a.xlsx', warnings: [] };
    },
  };
  const store = {
    state,
    today: TODAY,
    tomorrow: '2026-12-16',
    audit: [],
    boot: { templates: [], dataDir: '', outputDir: '' },
    run: async (_c: Command) => state,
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
  await press(byText('button', 'Νέα ερώτηση…'));
  return wire;
}
const openWho = async () => {
  await press(host?.querySelector('[data-kind="who"]'));
  await settle();
};

describe('«Πίνακας ατόμων» on the screen', () => {
  it('the card «Ποιοι…» opens the table of people: the groups by room with their lines, asked one at a time', async () => {
    const wire = await show();
    await openWho();
    expect(host?.querySelector('h1')?.textContent).toBe('Πίνακας ατόμων');
    expect(text()).toContain('ΠΟΙΟΙ ΜΠΑΙΝΟΥΝ');
    expect(text()).toContain('ΣΤΗΛΕΣ');
    expect(text()).toContain('ΟΜΑΔΕΣ ΚΑΙ ΣΕΙΡΑ');
    expect(wire.asked.map((q) => q.source)).toEqual(['people', 'people', 'duties']);
    expect(wire.asked[0].by).toEqual([{ field: '$who' }]);
    expect(rowsOf()).toHaveLength(5);
    const lines = [...host!.querySelectorAll('.an__pt-gl')].map((e) => e.textContent);
    expect(lines).toEqual([
      'Θ1 · 2 άτομα · 4 υπηρεσίες · μ.ό. 2,0',
      'Θ2 · 2 άτομα · 3 υπηρεσίες · μ.ό. 1,5',
      '— · 1 άτομο · 2 υπηρεσίες · μ.ό. 2,0',
    ]);
    expect(host?.querySelector('.an__pt-fill')?.getAttribute('style')).toContain('--bar');
    expect(text()).toContain('5 άτομα σε 3 ομάδες');
    expect(text()).not.toContain('Κανείς δεν ταιριάζει');
  });
  it('a new column asks ONLY its own question; a group of conditions (Ή) takes in the union of two rooms', async () => {
    const wire = await show();
    await openWho();
    const before = wire.asked.length;
    await press(byText('.an__add', '+ στήλη'));
    await press(byText('.an__field', 'Έξοδοι (πλήθος)'));
    await settle();
    expect(wire.asked.slice(before).map((q) => q.source)).toEqual(['exits']);
    expect(host?.querySelector('.an__pt')?.textContent).toContain('Έξοδοι (πλήθος)');
    // an «όρος» in group 1, then a group «Ή» with another
    const cond = async (value: string) => {
      await press(byText('.an__field', 'Θάλαμος'));
      const box = [...document.body.querySelectorAll('.an__values input')].find((i) =>
        i.closest('label')?.textContent?.includes(value),
      );
      await press(box);
      await press(byText('button', 'Βάλε το φίλτρο'));
    };
    await press(byText('.an__add', '+ όρος'));
    await cond('Θ1');
    await press(byText('.an__add', '+ ομάδα όρων (Ή)'));
    expect(host?.querySelector('.an__pp-or')?.textContent).toBe('Ή');
    await press([...document.body.querySelectorAll('.an__add')].filter((b) => b.textContent === '+ όρος')[1]);
    await cond('Θ2');
    await settle();
    const whoAsks = wire.asked.filter((q) => q.source === 'people' && q.by?.[0].field === '$who' && q.filters);
    expect(whoAsks.map((q) => q.filters)).toContainEqual([{ op: 'is', field: 'room', value: '2' }]);
    expect(rowsOf()).toHaveLength(4);
    expect(host?.querySelector('[data-person="p:5"]')).toBeNull();
  });
  it('the order button turns the rows at once (no new question); an empty group «Ή» takes in nobody more', async () => {
    const wire = await show();
    await openWho();
    const asked = wire.asked.length;
    const order = () => [...rowsOf()].map((r) => r.getAttribute('data-person'));
    const before = order();
    const dir = host?.querySelector('[aria-label="Από τον μεγαλύτερο"]');
    expect(dir).not.toBeNull();
    await press(dir);
    expect(host?.querySelector('[aria-label="Από τον μικρότερο"]')).not.toBeNull();
    expect(order()).not.toEqual(before);
    expect(wire.asked.length).toBe(asked);
    // a condition, then an empty group «Ή»: still only the people of the condition
    await press(byText('.an__add', '+ όρος'));
    await press(byText('.an__field', 'Θάλαμος'));
    const box = [...document.body.querySelectorAll('.an__values input')].find((i) =>
      i.closest('label')?.textContent?.includes('Θ1'),
    );
    await press(box);
    await press(byText('button', 'Βάλε το φίλτρο'));
    await settle();
    expect(rowsOf()).toHaveLength(2);
    await press(byText('.an__add', '+ ομάδα όρων (Ή)'));
    await settle();
    expect(rowsOf()).toHaveLength(2);
  });
  it('only the first rows of a group are drawn; «Δείξε κι άλλα» adds more, and the Excel gets every person', async () => {
    const wire = await show(80);
    await openWho();
    // 75 soldiers are in room 3
    expect(rowsOf().length).toBeLessThanOrEqual(2 + 2 + 1 + PEOPLE_ROWS);
    expect(text()).toContain('φαίνονται οι πρώτες ' + PEOPLE_ROWS + ' κάθε ομάδας');
    expect(text()).toContain('80 άτομα σε 4 ομάδες');
    const total = rowsOf().length;
    await press(byText('.an__link', 'Δείξε κι άλλα'));
    expect(rowsOf().length).toBe(total + PEOPLE_ROWS);
    await press(exact('Αποθήκευση σε Excel'));
    expect(wire.sheets).toHaveLength(1);
    expect(wire.sheets[0].rows).toHaveLength(80);
    expect(wire.sheets[0].heads).toEqual(['Ομάδα', 'Βαθμός και όνομα', 'Θάλαμος', 'Υπηρεσίες (πλήθος)']);
  });
  it('an empty answer says nobody fits, and the source switch starts the cadre table', async () => {
    await show();
    await openWho();
    await press(byText('.an__seg-btn', 'Στελέχη'));
    await settle();
    expect(text()).toContain('Κανείς δεν ταιριάζει');
    expect(host?.querySelector('.an__pt')).toBeNull();
  });
  it('«Άνοιξε ως πίνακα ατόμων» of the list «Ποιοι είναι» opens the people of the pressed number', async () => {
    const wire = await show(5, true);
    await press(byText('.an__qrow', 'Μέρες άδειας ανά θάλαμο'));
    await press(host?.querySelector('.an__mx-b'));
    expect(text()).toContain('Ποιοι είναι');
    await press(byText('button', 'Άνοιξε ως πίνακα ατόμων'));
    await settle();
    expect(host?.querySelector('h1')?.textContent).toBe('Πίνακας ατόμων');
    expect(text()).toContain('Μόνο τα 2 άτομα που πάτησες');
    expect(rowsOf()).toHaveLength(2);
    expect(wire.asked.some((q) => q.source === 'people' && q.by?.[0].field === '$who')).toBe(false);
    await press(host?.querySelector('[aria-label="Βγάλε τη λίστα των ατόμων"]'));
    await settle();
    expect(rowsOf()).toHaveLength(5);
  });
});
