// @vitest-environment jsdom
// «Άνοιξε ως πίνακα» of the list behind a number: the table made from the list, the filter «Στρατιώτης», the button on
// the screen, and that a table which names soldiers is never shared.
import { act, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { apply } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import {
  catalogueOf,
  optionsOf,
  PICKED_STAY,
  readDef,
  runTable,
  staysHome,
  type TableDef,
  type WhoAnswer,
  type WhoResult,
} from '../src/core/tableview';
import { readViews, type SavedView } from '../src/core/tableview/savedView';
import { condWords, filterCols, menWords, toConds } from '../src/renderer/pages/tableview/model/conds';
import { offered } from '../src/renderer/pages/tableview/model/edit';
import { listTable, menOf } from '../src/renderer/pages/tableview/model/openAsTable';
import { filterLine } from '../src/renderer/pages/tableview/model/out';
import { defOf } from '../src/renderer/pages/tableview/model/views';
import { WhoPanel } from '../src/renderer/pages/tableview/ui/WhoPanel';
import { fakeState } from './fixtures';
import {
  $,
  $$,
  byText,
  heads,
  open,
  people,
  press,
  setUp,
  show,
  tearDown,
  text,
  TODAY,
  type,
} from './support/tableview-screen';
import { sampleView } from './support/sample-views';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const state = fakeState(20);
const WHEN = { today: TODAY, now: 600 };
const month = (): TableDef => defOf(sampleView('month-days'), undefined);
const manFilter = (ids: number[]): TableDef['who'] => [[{ f: 'f.man', op: 'is', v: ids.map(String) }]];
const run = (def: TableDef, s = state) => {
  const r = runTable(s, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('the table made from a list', () => {
  const at = { col: 'str.present', row: '2026-12-23', pids: [2, 5] };

  it('takes its soldiers, rank and room, the columns that fit and the pressed day', () => {
    const from: TableDef = {
      ...month(),
      cols: ['str.present', 'pd.duty'],
      hide: ['2026-12-01'],
      rows: [[{ f: 'str.present', op: 'min', v: 1 }]],
      sort: { col: 'str.present', dir: 'down' },
    };
    expect(listTable(state, from, at, WHEN)).toEqual({
      v: 1,
      row: { by: 'person' },
      cols: ['f.rank', 'f.room', 'pd.duty'],
      period: { k: 'month' },
      who: manFilter([2, 5]),
      day: '2026-12-23',
    });
  });

  it('with no column that fits it adds «Κατάσταση»', () => {
    const def = listTable(state, month(), at, WHEN);
    expect(def.cols).toEqual(['f.rank', 'f.room', 'f.state']);
    const a = run(def);
    expect(
      a.rows
        .filter((r) => r.kind === 'row')
        .map((r) => r.pid)
        .sort(),
    ).toEqual([2, 5]);
  });

  it('keeps the pressed column first and only those soldiers in every period', () => {
    const from: TableDef = {
      v: 1,
      row: { by: 'group', key: 'room' },
      cols: ['str.total', 'pd.duty'],
      period: { k: 'today' },
    };
    const def = listTable(state, from, { col: 'pd.duty', row: 'g:1', pids: [3] }, WHEN);
    expect(def.cols).toEqual(['f.rank', 'f.room', 'pd.duty']);
    expect(def.day).toBeUndefined();
    for (const period of [{ k: 'today' }, { k: 'months3' }] as const)
      expect(
        run({ ...def, period })
          .rows.filter((r) => r.kind === 'row')
          .map((r) => r.pid),
      ).toEqual([3]);
  });

  it('a compared period gives its own days and no comparison', () => {
    const from: TableDef = {
      v: 1,
      row: { by: 'office' },
      cols: ['pd.duty'],
      period: { k: 'month' },
      turned: true,
      cmp: {
        by: 'period',
        list: [
          { k: 'back', n: 0 },
          { k: 'back', n: 1 },
        ],
      },
    };
    const def = listTable(state, from, { col: 'pd.duty', row: 'c:1', pids: [3] }, WHEN);
    expect(def.period).toEqual({ k: 'range', from: '2026-11-01', to: '2026-11-22' });
    expect([def.cmp, def.turned]).toEqual([undefined, undefined]);
  });

  it('lines with no soldier give nobody, and each soldier once', () => {
    const rows: WhoAnswer['rows'] = [
      { cid: 'c1', name: 'α', cells: [] },
      { name: 'β', cells: [] },
      { pid: 4, name: 'γ', cells: [] },
      { pid: 4, name: 'γ', cells: [] },
    ];
    expect(menOf(rows)).toEqual([4]);
    expect(menOf(rows.slice(0, 2))).toEqual([]);
  });
});

describe('the filter «Στρατιώτης»', () => {
  const col = () => catalogueOf(state).find((c) => c.id === 'f.man')!;

  it('is a filter, never a column, and not in «Όλη η Μονάδα»', () => {
    expect(col().name).toBe('Στρατιώτης');
    expect(offered(state, 'person', false).map((c) => c.id)).not.toContain('f.man');
    expect(filterCols(state, month(), 'who', false).map((c) => c.id)).toContain('f.man');
    expect(filterCols(state, month(), 'who', true).map((c) => c.id)).not.toContain('f.man');
    expect(optionsOf(state, 'f.man', TODAY).length).toBeGreaterThan(10);
  });

  it('says how many, or the one name, never all the names', () => {
    const one = state.people[0];
    expect(menWords(state, [String(one.id)])).toContain(one.last);
    expect(menWords(state, ['1', '2', '3'])).toBe('3 άτομα');
    const c = { f: 'f.man', op: 'is', v: ['1', '2'] } as const;
    expect(condWords(state, { ...c, v: [...c.v] }, TODAY)).toBe('Στρατιώτης: 2 άτομα');
    const def: TableDef = { ...month(), who: [[{ ...c, v: [...c.v] }]] };
    expect(filterLine(state, def, run(def))).toBe('Φίλτρα: Στρατιώτης: 2 άτομα');
    expect(toConds(state, [[{ f: 'f.man', op: 'is', v: ['1'] }]])).toEqual(manFilter([1]));
  });

  it('keeps 200 soldiers through a saved view', () => {
    const def: TableDef = { ...month(), who: manFilter(Array.from({ length: 200 }, (_, i) => i + 1)) };
    const read = readDef(def);
    expect(read.ok && read.def.who).toEqual(def.who);
    const view: SavedView = { id: 'v1', name: 'Πολλοί', def, at: TODAY, share: 'mine' };
    const saved = apply(emptyState(), { t: 'saveView', view }, { today: TODAY, newId: () => 'n' }).state.tableViews!;
    expect((readViews(saved)[0].def as TableDef).who).toEqual(def.who);
  });

  it('a soldier who left or was deleted stays in the filter and does not show', () => {
    const gone = { ...state, people: state.people.filter((p) => p.id !== 2), gone: [] };
    const out = { ...state, people: state.people.map((p) => (p.id === 2 ? { ...p, active: false } : p)) };
    const def: TableDef = {
      v: 1,
      row: { by: 'person' },
      cols: ['f.rank'],
      period: { k: 'today' },
      who: manFilter([2, 3]),
    };
    for (const s of [gone, out])
      expect(
        run(def, s)
          .rows.filter((r) => r.kind === 'row')
          .map((r) => r.pid),
      ).toEqual([3]);
    expect(menWords(gone, ['2'])).toBe('1 άτομο');
  });

  it('an app with no such column stops the table and names it, instead of showing everybody', async () => {
    vi.resetModules();
    vi.doMock('../src/core/tableview/catalogueSoldier', async (original) => {
      const real = await original<typeof import('../src/core/tableview/catalogueSoldier')>();
      return { factColumns: (s: never) => real.factColumns(s).filter((c) => c.id !== 'f.man') };
    });
    try {
      const older = await import('../src/core/tableview');
      const { missingFilters } = await import('../src/renderer/pages/tableview/model/savedViews');
      const def: TableDef = { ...month(), who: manFilter([1]) };
      expect(missingFilters(state, def)).toEqual(['f.man']);
      expect(older.runTable(state, def, WHEN)).toMatchObject({ ok: false });
    } finally {
      vi.doUnmock('../src/core/tableview/catalogueSoldier');
      vi.resetModules();
    }
  });
});

describe('a table that names soldiers is never shared', () => {
  const def: TableDef = { ...month(), who: manFilter([1, 2]) };
  const view: SavedView = { id: 'v1', name: 'Αυτοί', def, at: TODAY, share: 'mine' };
  const ctx = { today: TODAY, newId: () => 'n' };

  it('the command refuses save and rename with sharing; a copy stays mine', () => {
    expect(staysHome(def)).toBe(PICKED_STAY);
    expect(staysHome(month())).toBe('');
    for (const share of ['desks', 'down'] as const)
      expect(() => apply(emptyState(), { t: 'saveView', view: { ...view, share } }, ctx)).toThrow(PICKED_STAY);
    const s = apply(emptyState(), { t: 'saveView', view }, ctx).state;
    expect(() => apply(s, { t: 'renameView', id: 'v1', name: 'Αυτοί', share: 'down' }, ctx)).toThrow(PICKED_STAY);
    const copy = apply(s, { t: 'copyView', id: 'v1', name: 'Δύο' }, ctx).state.tableViews!;
    expect(copy.map((v) => v.share)).toEqual(['mine', 'mine']);
  });
});

describe('the button on the screen', () => {
  const button = () => byText('.tv__pfoot button', 'Άνοιξε ως πίνακα');
  const todayNumber = () => $$('.tv__r--today .tv__num')[0];

  it('opens a new table of the soldiers of the list, under the words of the panel', async () => {
    await show();
    await press(todayNumber());
    const n = $$('.tv__who tbody tr').length;
    const column = heads()[0];
    await press(button());
    await act(async () => new Promise((r) => setTimeout(r, 20)));
    expect($('.tv__who')).toBeNull();
    expect(text('.tv__view')).toBe(column + ' · Τρί 22/12');
    expect(people()).toHaveLength(n);
    expect(heads()).toEqual(['Βαθμός', 'Θάλαμος', 'Κατάσταση']);
    // a new table: it is never written over the view it came from
    expect(text('.tv__changed')).toContain('Αποθήκευση ως…');
    expect($$('.tv__changed .ui-btn').map((b) => b.textContent)).toEqual(['Αποθήκευση ως…']);
    expect(document.activeElement?.closest('.tv__t')).toBeTruthy();
    await open('filters');
    expect(text('.tv__values-btn')).toBe(n + ' άτομα');
    await press($('.tv__values-btn'));
    const boxes = $$('.tv__values-list li').length;
    await type($('.tv__values-find'), 'ζζζζ');
    expect(boxes).toBeGreaterThan(0);
    expect($$('.tv__values-list li')).toHaveLength(0);
    await press($('.tv__changed .tv__link'));
    expect(text('.tv__view')).not.toContain(' · Τρί 22/12');
    expect($('.tv__r--today')).toBeTruthy();
  });

  it('after a pressed reason the table has only those, and the reason is in the title', async () => {
    const away = (pid: number, type: 'LEAVE' | 'NOS') => ({ id: 's' + pid, pid, type, from: TODAY, to: TODAY });
    const s = { ...fakeState(20), statuses: [away(1, 'LEAVE'), away(2, 'LEAVE'), away(3, 'NOS')] };
    await show({ tvw: 'month-days' }, s);
    await press($('.tv__r--today .tv__num[data-col="str.away"]'));
    expect($$('.tv__who tbody tr')).toHaveLength(3);
    const chip = $('.tv__panel .tv__chip')!;
    const reason = chip.firstChild!.textContent!.trim();
    await press(chip);
    expect($$('.tv__who tbody tr')).toHaveLength(2);
    await press(button());
    await act(async () => new Promise((r) => setTimeout(r, 20)));
    expect(people()).toHaveLength(2);
    expect(text('.tv__view')).toContain(' · ' + reason);
  });

  it('is not there for another office, or for lines with no soldier', () => {
    const who = (rows: WhoAnswer['rows']): WhoResult => ({ ok: true, title: 't', heads: ['Όνομα'], rows, n: 1 });
    const html = (rows: WhoAnswer['rows'], own: boolean) =>
      renderToStaticMarkup(
        createElement(WhoPanel, {
          rowLabel: 'Τετ 23/12',
          colId: 'x',
          colName: 'Φεύγουν',
          who: who(rows),
          own,
          onClose() {},
          onTable() {},
        }),
      );
    const man = { pid: 1, name: 'α', cells: [] };
    expect(html([man], true)).toContain('Άνοιξε ως πίνακα');
    expect(html([man], false)).not.toContain('Άνοιξε ως πίνακα');
    expect(html([{ cid: 'c1', name: 'β', cells: [] }], true)).not.toContain('Άνοιξε ως πίνακα');
    expect(html([], true)).not.toContain('Άνοιξε ως πίνακα');
  });
});
