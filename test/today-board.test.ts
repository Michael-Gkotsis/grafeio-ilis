// The board of Ρυθμίσεις › Σήμερα and the changes of the stored page (pure).
import { describe, expect, it } from 'vitest';
import type { Settings } from '../src/core/model/settings';
import type { TodayPage } from '../src/core/model/todayPage';
import { changedView, withoutView } from '../src/core/tableview/todayViews';
import { addable, boardOf, jobRows, tileBase, tileRows } from '../src/renderer/pages/settings/model/todayBoard';
import {
  addedWidget,
  defaultPage,
  dropAt,
  droppedWidget,
  layoutCmd,
  movePast,
  movedWidget,
  pageNow,
  removedWidget,
  sizedWidget,
  storedPage,
  withJobKind,
  withTiles,
} from '../src/renderer/shared/lib/todayBoard';
import { NOW_TILES } from '../src/renderer/shared/lib/todayWidgets';

const st = (over: Partial<Settings> = {}) => ({ hide: [], ...over }) as unknown as Settings;
const ids = (p: TodayPage) => p.w.map((w) => w.id);
const VIEWS = [{ id: 'v1', name: 'Δύναμη ανά θάλαμο', def: {}, at: '', share: 'mine' }] as unknown as Parameters<
  typeof boardOf
>[2];
const seenOf = (s: Settings) => boardOf(s, null, VIEWS, 2).map((b) => b.id);

describe('the page with nothing stored', () => {
  it('is the page of always: the order of the screen, the views after the jobs, no sizes or tiles', () => {
    const s = st({ todayViews: [{ id: 'v1', show: 'table', wide: true }] });
    const page = defaultPage(s);
    expect(ids(page).slice(0, 5)).toEqual(['do', 'now', 'jobs', 'view:v1', 'endedToday']);
    expect(page.w.every((w) => w.size === undefined && w.tiles === undefined)).toBe(true);
    expect(storedPage(s)).toBeNull();
    expect(pageNow(s)).toEqual(page);
  });
  it('shows on the board only what is drawn: no card of the office above when there is none, no gone view', () => {
    const s = st({
      todayViews: [
        { id: 'v1', show: 'table' },
        { id: 'gone', show: 'table' },
      ],
    });
    expect(seenOf(s)).not.toContain('parent');
    expect(seenOf(s)).toContain('view:v1');
    expect(seenOf(s)).not.toContain('view:gone');
  });
  it('names the tiles of «do» and «now», and the size of a wide view', () => {
    const board = boardOf(st({ todayViews: [{ id: 'v1', show: 'table', wide: true }] }), null, VIEWS, 2);
    expect(board.find((b) => b.id === 'now')!.chips).toContain('Δύναμη');
    expect(board.find((b) => b.id === 'do')!.chips.length).toBeGreaterThan(2);
    expect(board.find((b) => b.id === 'view:v1')).toMatchObject({ name: 'Δύναμη ανά θάλαμο', size: 'l' });
  });
});

describe('changes of the page', () => {
  const page: TodayPage = { w: [{ id: 'do' }, { id: 'laterWidget' }, { id: 'now' }, { id: 'jobs' }] };

  it('moves past the neighbour the user sees; what he does not see stays', () => {
    const seen = ['do', 'now', 'jobs'];
    expect(ids(movedWidget(page, seen, 'now', -1))).toEqual(['now', 'do', 'laterWidget', 'jobs']);
    expect(ids(movedWidget(page, seen, 'do', 1))).toEqual(['laterWidget', 'now', 'do', 'jobs']);
    expect(ids(movedWidget(page, seen, 'do', -1))).toEqual(ids(page));
  });
  it('drops a widget at the place of another one', () => {
    expect(ids(droppedWidget(page, 'jobs', 'do'))).toEqual(['jobs', 'do', 'laterWidget', 'now']);
    expect(ids(droppedWidget(page, 'do', 'now'))).toEqual(['laterWidget', 'now', 'do', 'jobs']);
    expect(dropAt(['a'], 'b', 'a')).toEqual(['a']);
    expect(movePast(['a', 'b'], ['a', 'b'], 'z', 1)).toEqual(['a', 'b']);
  });
  it('adds at the end, removes, and keeps the unknown widget', () => {
    const less = removedWidget(page, 'now');
    expect(ids(less)).toEqual(['do', 'laterWidget', 'jobs']);
    expect(ids(addedWidget(less, 'now'))).toEqual(['do', 'laterWidget', 'jobs', 'now']);
  });
  it('sizes one widget and stores its tiles', () => {
    expect(sizedWidget(page, 'jobs', 'l').w[3]).toEqual({ id: 'jobs', size: 'l' });
    expect(withTiles(page, 'now', ['kol']).w[2]).toEqual({ id: 'now', tiles: ['kol'] });
  });
  it('switches a kind of job and keeps a kind a newer version wrote', () => {
    const off = withJobKind({ ...page, offJobs: ['laterKind'] }, 'ends', false);
    expect(off.offJobs).toEqual(['laterKind', 'ends']);
    expect(withJobKind(off, 'ends', true).offJobs).toEqual(['laterKind']);
    expect(withJobKind(withJobKind(page, 'ends', false), 'ends', true).offJobs).toBeUndefined();
  });
  it('is one setSettings; the reset deletes the page and leaves the views', () => {
    expect(layoutCmd(page, 'x')).toMatchObject({ t: 'setSettings', settings: { todayPage: page }, text: 'x' });
    const reset = layoutCmd(undefined, 'y') as { settings: Record<string, unknown> };
    expect(Object.keys(reset.settings)).toEqual(['todayPage']);
    expect(reset.settings.todayPage).toBeUndefined();
  });
  it('changes and removes a view of «Αναλύσεις»', () => {
    const list = [{ id: 'v1', show: 'table' as const }];
    expect(changedView(list, 'v1', { wide: true })[0].wide).toBe(true);
    expect(withoutView(list, 'v1')).toEqual([]);
  });
});

describe('the choices of a widget', () => {
  it('has the ticked tiles first in their order, then the others', () => {
    const page: TodayPage = { w: [{ id: 'now', tiles: ['away', 'newTile', 'dyn'] }] };
    const rows = tileRows(st(), page, 'now', 2);
    expect(rows.filter((r) => r.on).map((r) => r.key)).toEqual(['away', 'dyn']);
    expect(rows.map((r) => r.key).sort()).toEqual(NOW_TILES.map((t) => t.key).sort());
    // the unknown key stays in what is stored
    expect(tileBase(st(), page.w[0], 'now', 2)).toContain('newTile');
  });
  it('lists the jobs that can go off, with a tick for the ones that show', () => {
    const rows = jobRows(st(), { w: [], offJobs: ['ends'] });
    expect(rows.map((r) => r.key)).not.toContain('offices');
    expect(rows.find((r) => r.key === 'ends')!.on).toBe(false);
    expect(rows.find((r) => r.key === 'req')!.on).toBe(true);
  });
  it('offers what is open and not on the board', () => {
    const board = boardOf(st(), null, undefined, 2);
    // the page of the app has all but the two cards that only the user puts in
    expect(addable(st(), null, board).map((a) => a.id)).toEqual(['duties', 'notes']);
    const less = boardOf(st({ todayPage: { w: [{ id: 'jobs' }] } }), null, undefined, 2);
    const offered = addable(st(), null, less).map((a) => a.id);
    expect(offered).toContain('do');
    expect(offered).not.toContain('jobs');
    expect(offered).not.toContain('parent');
  });
});
