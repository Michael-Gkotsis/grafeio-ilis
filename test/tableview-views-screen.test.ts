// @vitest-environment jsdom
// The saved views on the page «Αναλύσεις», as the user does them, with the real commands on a fake database.
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { apply } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import type { Command } from '../src/core/commands/types';
import { offered } from '../src/renderer/pages/tableview/model/edit';
import { firstTicks, newDef, rowOf, sectionsFor, tilesFor } from '../src/renderer/pages/tableview/model/newView';
import { START_COLS, THINGS, type ThingKey } from '../src/core/tableview';
import { copyName, goneWords, keptDef, listViews, pickView } from '../src/renderer/pages/tableview/model/savedViews';
import { TableviewScreen } from '../src/renderer/pages/tableview';
import { SAMPLE_VIEWS, savedSamples } from './support/sample-views';
import { viewDef, type SavedView } from '../src/core/tableview/savedView';
import { mockApi } from '../src/renderer/shared/api/mockApi';
import { mockTableRun, mockTableWho } from '../src/renderer/shared/api/tableviewMock';
import { DEFAULT_PREFS, PrefsCtx, type Prefs } from '../src/renderer/shared/lib/prefs';
import { ScopeCtx, StoreCtx, type ScopeValue, type StoreValue } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { fakeState } from './fixtures';
import { StatefulNav } from './support/stateful-nav';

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
const button = (t: string, in_ = 'body') => $$(`${in_} button`).find((e) => e.textContent === t);
const press = async (el: Element | null | undefined) => {
  if (!el) throw new Error('nothing to press');
  await act(async () => {
    (el as HTMLElement).focus?.();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await flush();
};
const type = async (el: Element | null, value: string) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    set.call(el, value);
    el!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flush();
};
const openSwitch = () => press($('.tv__view'));
const row = (name: string) => $$('.tv__row').find((r) => r.querySelector('.tv__item-name')?.textContent === name)!;
const rowAct = async (name: string, act_: string) => {
  await openSwitch();
  await press([...row(name).querySelectorAll('.tv__act')].find((b) => b.textContent === act_));
};
const dialogButton = (t: string) => press(button(t, '.ui-dialog'));

let n = 0;
const view = (o: Partial<SavedView> = {}): SavedView => ({
  id: 'v1',
  name: 'Ο πίνακάς μου',
  def: SAMPLE_VIEWS[0].def,
  at: TODAY,
  share: 'mine',
  ...o,
});

interface Opts {
  views?: SavedView[];
  params?: Record<string, unknown>;
  /** Looks at an office below; the own office holds `views`. */
  away?: boolean;
}
async function show(o: Opts = {}) {
  const base: AppState = { ...fakeState(20), ...(o.views && { tableViews: o.views }) };
  const box = { own: base, prefs: { ...DEFAULT_PREFS } as Prefs, sent: [] as Command[] };
  const applyOn = (cmd: Command) => {
    box.sent.push(cmd);
    box.own = apply(box.own, cmd, { today: TODAY, newId: () => 'n' + ++n }).state;
    return box.own;
  };
  (window as unknown as { api: unknown }).api = {
    ...mockApi(),
    tableRun: async (s: never, def: never, when: never) => mockTableRun(base, s, def, when),
    tableWho: (s: never, def: never, r: string, c: string, when: never) => mockTableWho(base, s, def, r, c, when),
    viewCmd: async (cmd: Command) => ({ ok: true, text: '', views: applyOn(cmd).tableViews ?? [] }),
  };
  const copyState: AppState = { ...fakeState(20), tableViews: [view({ id: 'c1', name: 'Του λόχου' })] };
  function Host() {
    const [state, setState] = useState(o.away ? copyState : base);
    const [prefs, setPrefs] = useState(box.prefs);
    const [views, noteViews] = useState<SavedView[]>();
    const run = async (cmd: Command) => {
      const next = applyOn(cmd);
      setState(next);
      return next;
    };
    const undoMark = () => ({ label: 'Αναίρεση', fn: () => {} });
    const store = { state, today: TODAY, tomorrow: '2026-12-23', audit: [], run, undoMark };
    const scope: ScopeValue = {
      office: o.away ? ({ id: 'o1', name: '1ος Λόχος' } as never) : null,
      all: null,
      loading: false,
      setScope() {},
      notice: null,
      closeNotice() {},
      ...(o.away && { own: { state: box.own, run } as unknown as StoreValue, views, noteViews }),
    };
    const set = <K extends keyof Prefs>(k: K, v: Prefs[K]) => {
      box.prefs = { ...box.prefs, [k]: v };
      setPrefs(box.prefs);
    };
    const tree = React.createElement(
      ToastProvider,
      null,
      React.createElement(StatefulNav, { start: o.params }, React.createElement(TableviewScreen)),
    );
    return React.createElement(
      StoreCtx.Provider,
      { value: store as never },
      React.createElement(
        ScopeCtx.Provider,
        { value: scope },
        React.createElement(PrefsCtx.Provider, { value: { prefs, set, rail: false } }, tree),
      ),
    );
  }
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root?.render(React.createElement(Host)));
  await flush();
  return box;
}

/** A view that came from the office above: it cannot be written over. */
const above = () => view({ id: 'u:a', name: 'Από πάνω', from: { office: 'u', name: 'Μονάδα' } });
const titles = () => $$('.tv__group').map((e) => e.textContent);
const names = () => $$('.tv__item-name').map((e) => e.textContent);
/** Unticks a column in the «Στήλες» tab: the table is then changed. */
const change = async () => {
  await press($('.tv__tool[data-tool="cols"]'));
  await press(
    $$('.tv__col label.tv__tick')
      .find((l) => l.textContent === 'Παρόντες')
      ?.querySelector('input'),
  );
};

describe('the switch', () => {
  it('has no «Οι δικές μου» with no own view and offers a new one', async () => {
    await show({ views: [above()] });
    await openSwitch();
    expect(titles()).toEqual(['Από άλλα γραφεία']);
    expect(button('+ Νέα προβολή')).toBeTruthy();
  });
  it('lists own views with their actions; an unreadable one is grey with only «Διαγραφή»; no ready one', async () => {
    await show({ views: [view(), view({ id: 'v2', name: 'Νεότερη', def: { v: 9 } }), view({ id: 'v3', name: 'Άλλη' })] });
    await openSwitch();
    expect(titles()).toEqual(['Οι δικές μου']);
    expect(names()).toEqual(['Ο πίνακάς μου', 'Νεότερη', 'Άλλη']);
    const acts = (name: string) => [...row(name).querySelectorAll('.tv__act')].map((b) => b.textContent);
    // the first own view opens by itself, so it does not offer that
    expect(acts('Ο πίνακάς μου')).toEqual(['Αντίγραφο', 'Μετονομασία', 'Διαγραφή']);
    expect(acts('Άλλη')).toEqual(['Αντίγραφο', 'Μετονομασία', 'Άνοιγε πρώτη', 'Διαγραφή']);
    expect(acts('Νεότερη')).toEqual(['Διαγραφή']);
    expect(row('Νεότερη').textContent).toContain('Θέλει νεότερη έκδοση');
    await press(row('Νεότερη').querySelector('.tv__item'));
    expect(text('h1')).toContain('Ο πίνακάς μου');
  });
  it('views of another desk and of the office above have their own section and say who', async () => {
    await show({
      views: [
        view({ id: 'd', desk: 'd2', share: 'desks', name: 'Του 2ου' }),
        view({ id: 'u:a', name: 'Από πάνω', from: { office: 'u', name: 'Μονάδα' } }),
      ],
    });
    await openSwitch();
    expect(titles()).toEqual(['Από άλλα γραφεία']);
    expect(row('Του 2ου').textContent).toContain('από το d2');
    expect(row('Από πάνω').textContent).toContain('από Μονάδα');
  });
});

describe('open, change, save', () => {
  it('opens a view by id; an unknown id is the view that opens first', async () => {
    await show({ views: [view()], params: { tvw: 'v1' } });
    expect(text('h1')).toContain('Ο πίνακάς μου');
  });
  it('an unknown id falls back to the chosen first view', async () => {
    const box = await show({ views: [...savedSamples(), view()], params: { tvw: 'gone' } });
    expect(text('h1')).toContain(SAMPLE_VIEWS[0].name);
    await rowAct('Ο πίνακάς μου', 'Άνοιγε πρώτη');
    expect(box.prefs.tvFirst).toBe('v1');
    expect(text('h1')).toContain(SAMPLE_VIEWS[0].name); // the open view does not move
    await openSwitch();
    expect(row('Ο πίνακάς μου').textContent).toContain('ανοίγει πρώτη');
  });
  it('a changed own view says so, «Αποθήκευση» writes over it', async () => {
    const box = await show({ views: [view()], params: { tvw: 'v1' } });
    expect($('.tv__changed')).toBeNull();
    await change();
    expect(text('.tv__changed')).toContain('αλλαγμένη');
    await press(button('Αποθήκευση', '.tv__changed'));
    expect($('.tv__changed')).toBeNull();
    expect(box.own.tableViews).toHaveLength(1);
    expect(viewDef(box.own.tableViews![0])!.cols).not.toContain('str.present');
  });
  it("«Πάρ' το πίσω» takes the change back", async () => {
    const box = await show({ views: [view()], params: { tvw: 'v1' } });
    await change();
    await press(button("Πάρ' το πίσω", '.tv__changed'));
    expect($('.tv__changed')).toBeNull();
    expect(box.sent).toEqual([]);
  });
  it('a view from above has only «Αποθήκευση ως…», which makes a new own view and opens it', async () => {
    const box = await show({ views: [above()] });
    await change();
    expect(button('Αποθήκευση', '.tv__changed')).toBeUndefined();
    await press(button('Αποθήκευση ως…', '.tv__changed'));
    await dialogButton('Αποθήκευση');
    expect(text('.tv__err')).toBe('Δώσε ένα όνομα στην προβολή');
    await type($('#tv-name'), 'Χωρίς παρόντες');
    await dialogButton('Αποθήκευση');
    expect($('.ui-dialog')).toBeNull();
    expect(text('h1')).toContain('Χωρίς παρόντες');
    expect($('.tv__changed')).toBeNull();
    expect(box.own.tableViews![1]).toMatchObject({ name: 'Χωρίς παρόντες', share: 'mine' });
    expect(text('.ui-dialog')).toBe('');
  });
});

describe('the actions of a view', () => {
  it('opens a saved view with a row of the user and copies it with the row', async () => {
    const def = {
      v: 1,
      row: { by: 'group', key: 'room' },
      cols: ['str.total'],
      period: { k: 'month' },
      ownRows: [
        {
          id: 'row:aaaaaa',
          name: 'Δύο θάλαμοι',
          kind: 'sum',
          f: { t: 'op', op: 'plus', a: { t: 'col', id: 'g:1' }, b: { t: 'col', id: 'g:2' } },
        },
      ],
    };
    const box = await show({ views: [view({ def })], params: { tvw: 'v1' } });
    expect(text('.tv__r--mine')).toContain('Δύο θάλαμοι');
    expect($('.tv__changed')).toBeNull();
    await rowAct('Ο πίνακάς μου', 'Αντίγραφο');
    expect(viewDef(box.own.tableViews![1])).toEqual(def);
  });
  it('copy opens the copy', async () => {
    const box = await show({ views: [view()] });
    await rowAct('Ο πίνακάς μου', 'Αντίγραφο');
    expect(text('h1')).toContain('Ο πίνακάς μου (αντίγραφο)');
    expect(box.own.tableViews).toHaveLength(2);
  });
  it('copy of a view from above makes an own one', async () => {
    const box = await show({ views: [above()] });
    await rowAct('Από πάνω', 'Αντίγραφο');
    expect(box.own.tableViews![1].name).toBe('Από πάνω (αντίγραφο)');
    expect(box.own.tableViews![1].from).toBeUndefined();
    expect(viewDef(box.own.tableViews![1])).toEqual(SAMPLE_VIEWS[0].def);
  });
  it('rename', async () => {
    const box = await show({ views: [view()] });
    await rowAct('Ο πίνακάς μου', 'Μετονομασία');
    expect(text('.ui-dialog')).toContain('Μετονομασία προβολής');
    await type($('#tv-name'), 'Άλλο όνομα');
    await dialogButton('Μετονομασία');
    expect(box.own.tableViews![0].name).toBe('Άλλο όνομα');
  });
  it('delete asks first and names the view; the next view opens', async () => {
    const box = await show({ views: [view(), view({ id: 'v2', name: 'Δεύτερη' })], params: { tvw: 'v1' } });
    await rowAct('Ο πίνακάς μου', 'Διαγραφή');
    expect(text('.ui-dialog')).toContain('Να διαγραφεί η προβολή «Ο πίνακάς μου»;');
    await dialogButton('Άκυρο');
    expect(box.own.tableViews).toHaveLength(2);
    await rowAct('Ο πίνακάς μου', 'Διαγραφή');
    await dialogButton('Διαγραφή');
    expect(box.own.tableViews!.map((v) => v.name)).toEqual(['Δεύτερη']);
    expect(text('h1')).toContain('Δεύτερη');
    expect(text()).toContain('Διαγράφηκε η προβολή «Ο πίνακάς μου»');
    expect(text()).toContain('Αναίρεση');
  });
});

describe('a column that is not there', () => {
  const withGone = (o: Record<string, unknown>) =>
    view({ def: { ...SAMPLE_VIEWS[0].def, ...o }, names: { 'gone.col': 'Παλιά υπηρεσία' } });
  it('the table opens without it and says which; it is not «αλλαγμένη» and the view stays as it was', async () => {
    const box = await show({ views: [withGone({ cols: ['str.present', 'gone.col'] })], params: { tvw: 'v1' } });
    expect(text('.tv__gone')).toBe('Η στήλη «Παλιά υπηρεσία» δεν υπάρχει πια');
    expect($$('tbody tr[data-key]').length).toBeGreaterThan(0);
    expect($('.tv__changed')).toBeNull();
    expect((box.own.tableViews![0].def as { cols: string[] }).cols).toContain('gone.col');
  });
  it('a filter on it stops the table, names it and opens «Φίλτρα»; taking the line out shows the table', async () => {
    await show({ views: [withGone({ who: [[{ f: 'gone.col', op: 'min', v: 1 }]] })], params: { tvw: 'v1' } });
    expect(text('.tv__empty')).toContain('Το φίλτρο για τη στήλη «Παλιά υπηρεσία» δεν γίνεται πια');
    expect($('tbody')).toBeNull();
    await press(button('Φίλτρα', '.tv__empty'));
    expect(text('.tv__panel')).toContain('Παλιά υπηρεσία (δεν υπάρχει πια)');
    await press($('.tv__panel [aria-label^="Βγάλε"]'));
    expect($('.tv__empty')).toBeNull();
    expect($$('tbody tr[data-key]').length).toBeGreaterThan(0);
  });
});

describe('«Νέα προβολή»', () => {
  it('every tile and tick gives columns that exist and fit', () => {
    const state = fakeState(20);
    for (const tile of tilesFor(state, true)) {
      const at = rowOf(state, tile.id, '');
      const ok = new Set(offered(state, at, false).map((c) => c.id));
      for (const sec of sectionsFor(state, at)) {
        const missing = sec.cols[at.by]!.filter((id) => !ok.has(id));
        expect({ tile: tile.id, section: sec.id, missing }).toEqual({ tile: tile.id, section: sec.id, missing: [] });
        expect(newDef(state, at, [sec.id], false).cols.length).toBeGreaterThan(0);
      }
    }
  });
  it('every tick of every thing of «Κάτι άλλο» gives columns that exist and fit', () => {
    const state = fakeState(20);
    for (const of of Object.keys(THINGS) as ThingKey[]) {
      const at = rowOf(state, 'thing', '', of);
      const ok = new Set(offered(state, at, false).map((c) => c.id));
      expect(firstTicks(state, at).length).toBeGreaterThan(0);
      for (const sec of sectionsFor(state, at)) {
        expect({ of, section: sec.id, missing: sec.cols.thing!.filter((id) => !ok.has(id)) })
          .toEqual({ of, section: sec.id, missing: [] });
        expect(sec.cols.thing!.length).toBeGreaterThan(0);
        expect(newDef(state, at, [sec.id], false).cols).toEqual(sec.cols.thing);
      }
      expect(newDef(state, at, firstTicks(state, at), false).cols).toEqual(START_COLS[of]);
    }
  });
  it('a new view of a thing opens its table', async () => {
    const box = await show({ views: [view()] });
    await openSwitch();
    await press(button('+ Νέα προβολή'));
    await press($$('.tv__tile').find((t) => t.textContent!.startsWith('Κάτι άλλο')));
    await type($('#tv-new-name'), 'Υπηρεσίες μία μία');
    await dialogButton('Φτιάξε τον πίνακα');
    const def = viewDef(box.own.tableViews![1])!;
    expect(def.row.by).toBe('thing');
    expect(def.cols.length).toBeGreaterThan(0);
  });
  it('the window saves at once and opens the table', async () => {
    const box = await show({ views: [view()] });
    await openSwitch();
    await press(button('+ Νέα προβολή'));
    expect(text('.ui-dialog')).toContain('Τι είναι μια γραμμή του πίνακα');
    await press($$('.tv__tile').find((t) => t.textContent!.startsWith('Θάλαμος')));
    await type($('#tv-new-name'), 'Θάλαμοι');
    await dialogButton('Φτιάξε τον πίνακα');
    expect(text('h1')).toContain('Θάλαμοι');
    const def = viewDef(box.own.tableViews![1])!;
    expect(def.row).toEqual({ by: 'group', key: 'room' });
    expect(def.cols).toEqual(['str.total', 'str.present', 'str.away']);
    expect($$('tbody tr[data-key]').length).toBeGreaterThan(0);
  });
  it('«ξεκίνα από μια προβολή» takes its table', async () => {
    const box = await show({ views: savedSamples() });
    await openSwitch();
    await press(button('+ Νέα προβολή'));
    await press($('[aria-label="Ή ξεκίνα από μια προβολή που υπάρχει"]'));
    await press($$('.ui-dd__pop [role="option"]').find((o) => o.textContent === SAMPLE_VIEWS[1].name));
    await type($('#tv-new-name'), 'Σαν τη δεύτερη');
    await dialogButton('Φτιάξε τον πίνακα');
    expect(viewDef(box.own.tableViews!.at(-1)!)).toEqual(SAMPLE_VIEWS[1].def);
  });
});

describe('looking at an office below', () => {
  it('lists my views first, then the views of that office read only; a save goes to my office', async () => {
    const box = await show({ away: true, views: [view()] });
    await openSwitch();
    expect(titles()).toEqual(['Οι δικές μου', 'Από το γραφείο που βλέπεις']);
    expect([...row('Του λόχου').querySelectorAll('.tv__act')].map((b) => b.textContent)).toEqual(['Αντίγραφο']);
    await press([...row('Του λόχου').querySelectorAll('.tv__act')][0]);
    expect(box.sent.map((c) => c.t)).toEqual(['saveView']);
    expect(box.own.tableViews!.map((v) => v.name)).toEqual(['Ο πίνακάς μου', 'Του λόχου (αντίγραφο)']);
    expect(text('h1')).toContain('Του λόχου (αντίγραφο)');
  });
});

describe('the small rules', () => {
  it('copy names, gone words, the kept period', () => {
    expect(copyName('Α', ['Α (αντίγραφο)'])).toBe('Α (αντίγραφο 2)');
    expect(copyName('α'.repeat(60), [])).toHaveLength(60);
    expect(goneWords([])).toBe('');
    expect(goneWords(['a', 'b'], { a: 'Χ' })).toBe('2 στήλες δεν υπάρχουν πια: «Χ», «χωρίς όνομα»');
    expect(keptDef({ ...SAMPLE_VIEWS[0].def, period: { k: 'month', ym: '2026-05' } }).period).toEqual({ k: 'month' });
  });
  it('a view of another office with the id of an own one stays apart', () => {
    const list = listViews({
      own: [view()],
      copy: [view({ name: 'Ξένη' })],
      desk: 'main',
      deskNames: {},
    });
    expect(list.map((v) => v.id).slice(0, 2)).toEqual(['v1', 'copy:v1']);
    expect(pickView(list, 'copy:v1', undefined)?.name).toBe('Ξένη');
  });
});
