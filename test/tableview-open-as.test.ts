// How a view opens: the stored choice, its reader, the command that keeps it and the choice kept on this PC.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import type { SavedView } from '../src/core/model/tableView';
import { readViewLook } from '../src/core/tableview/chartLook';
import { READY_VIEWS } from '../src/core/tableview/ready';
import { readViews } from '../src/core/tableview/savedView';
import type { Chart } from '../src/renderer/pages/tableview/model/chart';
import { drawnLook, openLookOf } from '../src/renderer/pages/tableview/model/openLook';
import type { PageView } from '../src/renderer/pages/tableview/model/savedViews';

const view: SavedView = { id: 'v1', name: 'Δική μου', def: READY_VIEWS[0].def, at: '2026-12-01', share: 'mine' };
const save = (s: ReturnType<typeof emptyState>, v: SavedView) =>
  apply(s, { t: 'saveView', view: v }, { today: '2026-12-22', newId: () => 'x' }).state;

describe('the stored choice', () => {
  it('only «chart» is stored; junk is a table', () => {
    for (const junk of [undefined, null, 'chart', {}, { open: 'table' }]) expect(readViewLook(junk)).toBeUndefined();
    expect(readViewLook({ open: 'chart', chart: 7 })).toEqual({ open: 'chart' });
    expect(readViewLook({ open: 'chart', chart: { type: 'line' } })).toEqual({
      open: 'chart',
      chart: { type: 'line' },
    });
  });
  it('a saved view keeps it through the reader; a junk one is dropped, an old view has none', () => {
    const [kept] = readViews([{ ...view, look: { open: 'chart' } }]);
    expect(kept.look).toEqual({ open: 'chart' });
    expect(readViews([{ ...view, look: 'chart' }])[0]).not.toHaveProperty('look');
    expect(readViews([view])[0]).not.toHaveProperty('look');
  });
  it('one command stores it, and one without it takes it out', () => {
    const chart = save(emptyState(), { ...view, look: { open: 'chart' } });
    expect(chart.tableViews?.[0].look).toEqual({ open: 'chart' });
    expect(save(chart, view).tableViews?.[0]).not.toHaveProperty('look');
  });
});

describe('which choice counts', () => {
  const page = (canChange: boolean): PageView =>
    ({ id: 'v1', canChange, saved: { ...view, look: { open: 'chart' } } }) as PageView;
  it('the view itself when it can be changed, else this PC', () => {
    expect(openLookOf(page(true), {})).toEqual({ open: 'chart' });
    expect(openLookOf(page(false), {})).toBeUndefined();
    expect(openLookOf(page(false), { v1: { open: 'chart' } })).toEqual({ open: 'chart' });
    expect(openLookOf(page(false), { v1: 'junk' })).toBeUndefined();
  });
  it('keeps the type and columns the chart shows now', () => {
    const chart = { kind: 'line', head: { chosen: [{ id: 'str.present', slot: 2 }] } } as unknown as Chart;
    expect(drawnLook(chart, {})).toEqual({ type: 'line', cols: [{ id: 'str.present', slot: 2 }] });
    expect(drawnLook({ kind: 'none' } as unknown as Chart, {})).toEqual({});
  });
});
