// @vitest-environment jsdom
// «Αναλύσεις» with closed functions («Ρυθμίσεις › Λειτουργίες», step 4, part B): their views, columns and words do not
// show, and a saved view keeps what is closed. Every panel of the page: closed-tables-walk.test.ts.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  catalogueOf,
  readyViews,
  runTable,
  THINGS,
  thingCols,
  type TableDef,
  type ThingKey,
} from '../src/core/tableview';
import { colFn, defShown, viewShown, withClosed } from '../src/renderer/pages/tableview';
import { skipKinds } from '../src/renderer/pages/tableview/model/shownCols';
import { colWords } from '../src/renderer/pages/tableview/model/shownWords';
import { setupHide } from '../src/renderer/shared/lib/functions';
import { closing, MIXED, pageViews, world } from './support/closed-tables-world';
import { $, $$, press, setUp, show, tearDown, tick } from './support/tableview-screen';
import { thingsWorld } from './support/tableview-things-world';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

describe('closed functions on the tables page', () => {
  it('every column of the catalogue and of every thing has a function', () => {
    const s = thingsWorld();
    const all = [...catalogueOf(s), ...(Object.keys(THINGS) as ThingKey[]).flatMap((of) => thingCols(s, of))];
    expect(all.filter((c) => !colFn(c)).map((c) => c.id)).toEqual([]);
  });

  it('with everything open nothing changes', () => {
    const s = world([]);
    for (const v of readyViews(true)) expect(defShown(s.settings, v.def)).toBe(v.def);
    for (const c of catalogueOf(s)) expect(colWords(s.settings, c)).toBe(c);
    expect(pageViews(s)).toHaveLength((s.tableViews?.length ?? 0) + 7);
  });

  it('a view goes when its lines, its filter or all its columns are closed', () => {
    const st = { hide: closing('guard') };
    expect(viewShown(st, { def: MIXED })).toBe(true);
    expect(defShown(st, MIXED)).toMatchObject({ cols: ['str.present', 'cat.abs'], bars: ['str.present'] });
    expect(defShown(st, MIXED).sort).toBeUndefined();
    expect(viewShown(st, { def: { ...MIXED, cols: ['duty.men'] } })).toBe(false);
    expect(viewShown(st, { def: { ...MIXED, rows: [[{ f: 'duty.men', op: 'min', v: 1 }]] } })).toBe(false);
    expect(viewShown(st, { def: { ...MIXED, row: { by: 'thing', of: 'seat' } } })).toBe(false);
    expect(viewShown({ hide: setupHide('cadre') }, { def: { ...MIXED, row: { by: 'person' } } })).toBe(false);
  });

  it('a table of «Κατάσταση» leaves out the records of a closed page', () => {
    const s = thingsWorld();
    const kinds = (hide: string[]) => {
      const def: TableDef = { v: 1, row: { by: 'thing', of: 'status' }, cols: ['status.kind'], period: { k: 'month' } };
      const r = runTable(s, def, { today: '2026-12-22', now: 600, ...skipKinds({ hide }) });
      return new Set(r.ok ? r.rows.map((row) => row.cells[0]) : []);
    };
    expect(skipKinds({ hide: [] })).toEqual({});
    const all = kinds([]);
    expect(all.has('Άδεια') && all.size > 1).toBe(true);
    const left = kinds(closing('records.leave'));
    expect([...left]).toEqual([...all].filter((k) => k !== 'Άδεια'));
  });

  it('with only the cadre left the first ready view is a table of the cadre', () => {
    const ready = pageViews(world(setupHide('cadre'))).filter((v) => v.section === 'ready');
    expect(ready[0].def.cols.length).toBeGreaterThan(0);
  });

  it('writing over a view keeps the closed columns, sort and bars at their place', () => {
    const st = { hide: closing('guard') };
    const next = { ...defShown(st, MIXED), cols: ['cat.abs', 'str.present'] };
    const saved = withClosed(st, MIXED, next);
    expect(saved.cols).toEqual(['cat.abs', 'str.present', 'duty.men']);
    expect(saved.sort).toEqual(MIXED.sort);
    expect(saved.bars).toEqual(['str.present', 'duty.men']);
    expect(withClosed(st, MIXED, defShown(st, MIXED)).cols).toEqual(MIXED.cols);
  });

  it('a percentage or a time split of a closed column goes from the page and comes back when the view is written', () => {
    const st = { hide: closing('guard') };
    const stored: TableDef = {
      ...MIXED,
      split: { step: 'month', col: 'duty.men' },
      pct: {
        'str.present': { show: 'both', of: { col: 'duty.men' } },
        'duty.men': { show: 'pct', of: 'total' },
        'cat.abs': { show: 'pct', of: 'row' },
      },
    };
    const shown = defShown(st, stored);
    expect(shown.split).toBeUndefined();
    expect(shown.pct).toEqual({ 'cat.abs': { show: 'pct', of: 'row' } });
    const saved = withClosed(st, stored, shown);
    expect(saved.pct).toEqual(stored.pct);
    expect(saved.split).toEqual(stored.split);
  });

  it('«Αποθήκευση» on the page writes the view back with its closed column', async () => {
    const { sent } = await show({ tvw: 'v-mixed' }, world(closing('guard')));
    await press($('.tv__tool[data-tool="cols"]'));
    await press(tick('Απόντες'));
    await press($$('button').find((b) => b.textContent === 'Αποθήκευση'));
    const cmd = sent[0] as { t: string; view: { def: TableDef } };
    expect(cmd.t).toBe('saveView');
    expect(cmd.view.def.cols.slice(0, 2)).toEqual(['str.present', 'duty.men']);
    expect(cmd.view.def.sort).toEqual(MIXED.sort);
  });
});
