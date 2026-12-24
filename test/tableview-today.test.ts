// The pure rules of «Σήμερα» from the analyses: the stored list and its reader, the one command, which views are drawn
// and offered, and the small table of a card.
import { describe, expect, it } from 'vitest';
import { colById, runTable, type TableDef } from '../src/core/tableview';
import { readTodayViews, TODAY_MAX, type TodayView } from '../src/core/tableview/todayViews';
import { SETTINGS_DESK } from '../src/core/org/deskMap';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import type { PageView } from '../src/renderer/pages/tableview/model/savedViews';
import { todayPlan } from '../src/renderer/pages/tableview/model/todayPlan';
import { cardTable, moreWords } from '../src/renderer/pages/tableview/model/todayTable';
import {
  changedView,
  pickedList,
  swappedViews,
  todayCmd,
  withoutView,
} from '../src/renderer/pages/tableview/model/todayViews';
import { apply } from '../src/shared/commands';
import { emptyState } from '../src/core/model/state';
import { WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

const table = (id: string, show: TodayView['show'] = 'table', wide?: true): TodayView => ({
  id,
  show,
  ...(wide && { wide }),
});
const ids = (l: readonly TodayView[]) => l.map((v) => v.id);

describe('the reader', () => {
  it('junk gives an empty list; bad entries and repeats are dropped', () => {
    for (const junk of [undefined, null, 'x', 3, {}]) expect(readTodayViews(junk)).toEqual([]);
    expect(readTodayViews([1, null, {}, { id: '' }, { id: 'a', show: 'pie', wide: 'yes' }, { id: 'a' }])).toEqual([
      { id: 'a', show: 'table' },
    ]);
    expect(readTodayViews([{ id: 'b', show: 'chart', wide: true, more: 1 }])).toEqual([table('b', 'chart', true)]);
  });
  it('keeps at most six', () => {
    const many = Array.from({ length: 9 }, (_, i) => table('v' + i));
    expect(readTodayViews(many)).toHaveLength(TODAY_MAX);
    expect(TODAY_MAX).toBe(6);
  });
  it('is a setting of this PC that never travels', () => {
    expect(SETTINGS_DESK.todayViews).toBe('local');
  });
});

describe('the changes of the list', () => {
  const list = [table('a'), table('b', 'chart', true), table('c')];
  it('remove, change and swap', () => {
    expect(ids(withoutView(list, 'b'))).toEqual(['a', 'c']);
    expect(changedView(list, 'b', { show: 'table' })[1]).toEqual(table('b', 'table', true));
    expect(changedView(list, 'b', { wide: false })[1]).toEqual(table('b', 'chart'));
    expect(ids(swappedViews(list, 'c', 'a'))).toEqual(['c', 'b', 'a']);
    expect(swappedViews(list, 'c', 'zz')).toBe(list);
  });
  it('one command, one undo', () => {
    const cmd = todayCmd(list, 'Άλλαξαν οι προβολές στο Σήμερα');
    const r = apply(emptyState(), cmd, { today: WHEN.today, newId: () => 'x' });
    expect(r.state.settings.todayViews).toEqual(list);
    expect(r.text).toContain('Άλλαξαν οι προβολές στο Σήμερα');
  });
  it('the window keeps order and width, adds at the end, keeps a blocked view and drops a gone one', () => {
    const chosen = [table('gone'), table('blocked'), table('keep', 'table', true), table('off')];
    const next = pickedList(chosen, {
      picks: { keep: 'chart', days: 'table', bars: 'chart' },
      listed: new Set(['blocked', 'keep', 'off', 'days', 'bars']),
      offered: [
        { id: 'keep', byDay: false },
        { id: 'off', byDay: false },
        { id: 'days', byDay: true },
        { id: 'bars', byDay: true },
      ],
    });
    expect(next).toEqual([
      table('blocked'),
      table('keep', 'chart', true),
      table('days', 'table', true),
      table('bars', 'chart'),
    ]);
  });
});

describe('what is drawn and offered', () => {
  const pv = (id: string, over: Partial<PageView> = {}): PageView =>
    ({ id, name: id, section: 'own', readable: true, canChange: false, ...over }) as PageView;
  const list = [pv('a'), pv('newer', { readable: false }), pv('blocked'), pv('theirs', { section: 'copy' })];
  const problem = (v: PageView) => (v.id === 'blocked' ? 'Λείπει στήλη' : '');
  it('leaves out what is gone or of another office; a view that cannot be asked says why', () => {
    const plan = todayPlan(
      list,
      ['a', 'gone', 'theirs', 'newer', 'blocked'].map((id) => table(id)),
      problem,
    );
    expect(plan.cards.map((c) => [c.view.id, !!c.problem])).toEqual([
      ['a', false],
      ['newer', true],
      ['blocked', true],
    ]);
    expect(plan.offered.map((v) => v.id)).toEqual(['a']);
  });
});

describe('the small table', () => {
  const s = world();
  const card = (def: TableDef, wide = false) => {
    const a = runTable(s, def, WHEN);
    if (!a.ok) throw new Error(a.error);
    const cols = def.cols.flatMap((id) => colById(s, id) ?? []);
    return cardTable(gridOf(def, a, cols, WHEN.today), def, wide);
  };
  const def = (id: string) => sampleViews(false).find((v) => v.id === id)!.def;

  it('a long table shows six rows on a half card and four on a whole one, then «Σύνολο»', () => {
    const half = card(def('month-duty-people'));
    expect(half.rows).toHaveLength(6);
    expect(half.more).toBeGreaterThan(0);
    expect(half.line).toBe('person');
    const wide = card(def('next-14'), true);
    expect(wide.rows).toHaveLength(4);
    expect(wide.more).toBe(10);
    expect(wide.line).toBe('day');
  });
  it('a short table is whole', () => {
    const t = card({ ...def('today-rooms'), hide: [] });
    expect(t.more === 0 || t.rows.length === 6).toBe(true);
    expect(t.head.length).toBe(t.words.length);
    expect(t.rows[0].cells).toHaveLength(t.head.length);
  });
  it('a turned table keeps the numbers as rows', () => {
    const t = card({ ...def('today-rooms'), turned: true });
    expect(t.line).toBe('line');
    expect(t.rows.map((r) => r.cells.length)).toEqual(t.rows.map(() => t.head.length));
  });
  it('the words of the link', () => {
    expect(moreWords('day', 10)).toBe('Δες και τις άλλες 10 μέρες');
    expect(moreWords('day', 1)).toBe('Δες και την άλλη μέρα');
    expect(moreWords('person', 3)).toBe('Δες και τους άλλους 3 στρατιώτες');
    expect(moreWords('line', 2)).toBe('Δες και τις άλλες 2 γραμμές');
  });
  it('the words of the link when columns do not fit', () => {
    expect(moreWords('line', 0, 1)).toBe('Όλος ο πίνακας (1 στήλη ακόμα)');
    expect(moreWords('line', 0, 2)).toBe('Όλος ο πίνακας (2 στήλες ακόμα)');
    expect(moreWords('day', 10, 2)).toBe('Όλος ο πίνακας (10 μέρες και 2 στήλες ακόμα)');
    expect(moreWords('person', 1, 1)).toBe('Όλος ο πίνακας (1 στρατιώτης και 1 στήλη ακόμα)');
  });
});
