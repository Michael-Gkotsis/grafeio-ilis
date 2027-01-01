// The stored page of «Σήμερα»: its reader, the layout it gives, the job switches and the tiles (pure).
import { describe, expect, it } from 'vitest';
import type { Settings } from '../src/core/model/settings';
import type { AppState } from '../src/shared/domain';
import { scopedState } from '../src/renderer/app/scopeStore';
import { readTodayPage } from '../src/core/today/readPage';
import { hiddenUrgent, layoutOf, splitJobs } from '../src/renderer/pages/today/model/layout';
import { chosenTileKeys, tileKeys } from '../src/renderer/pages/today/model/tiles';
import { JOB_KINDS, WIDGETS, isKeepKind, viewIdOf, viewWidgetId } from '../src/renderer/shared/lib/todayWidgets';

const st = (over: Partial<Settings> = {}) => ({ hide: [], ...over }) as unknown as Settings;

describe('readTodayPage', () => {
  it('is null without an object with a list of widgets', () => {
    for (const junk of [undefined, null, 3, 'x', [], {}, { w: 'x' }]) expect(readTodayPage(junk)).toBeNull();
  });
  it('keeps an empty page', () => {
    expect(readTodayPage({ w: [] })).toEqual({ w: [] });
  });
  it('drops junk, repeats and a bad size, and keeps what a newer version wrote', () => {
    const page = readTodayPage({
      w: [
        null,
        { id: '' },
        { id: 'jobs', size: 'xl' },
        { id: 'jobs', size: 's' },
        { id: 'later', size: 'l', tiles: ['a', 'a', 4, 'new'], extra: 1 },
      ],
      offJobs: ['notes', 'notes', 7, 'laterKind'],
    });
    expect(page).toEqual({
      w: [{ id: 'jobs' }, { id: 'later', size: 'l', tiles: ['a', 'new'] }],
      offJobs: ['notes', 'laterKind'],
    });
  });
  it('holds at most 60 widgets, 30 tiles and 60 kinds', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => 'x' + i);
    const page = readTodayPage({
      w: many(70).map((id) => ({ id, tiles: many(40) })),
      offJobs: many(70),
    })!;
    expect([page.w.length, page.w[0].tiles?.length, page.offJobs?.length]).toEqual([60, 30, 60]);
  });
});

describe('layoutOf', () => {
  it('is null with no stored page', () => {
    expect(layoutOf(st())).toBeNull();
  });
  it('keeps the order, gives the size of the widget when the stored one is not allowed, and skips unknown ids', () => {
    const page = { w: [{ id: 'jobs', size: 's' as const }, { id: 'later' }, { id: 'kol', size: 's' as const }] };
    expect(layoutOf(st({ todayPage: page }))).toEqual([
      { id: 'jobs', size: 'l' },
      { id: 'kol', size: 's' },
    ]);
  });
  it('leaves out a widget of a closed function', () => {
    const page = { w: [{ id: 'ends' }, { id: 'jobs' }] };
    const closed = st({ todayPage: page, hide: ['@2', 'ends'] });
    expect(layoutOf(closed)?.map((w) => w.id)).toEqual(['jobs']);
  });
  it('takes views from todayViews: its width, none without an entry there, the new ones last', () => {
    const todayViews = [
      { id: 'a', show: 'table' as const, wide: true as const },
      { id: 'b', show: 'table' as const },
    ];
    const page = { w: [{ id: 'view:gone' }, { id: 'view:a', size: 's' as const }, { id: 'jobs' }] };
    expect(layoutOf(st({ todayPage: page, todayViews }))).toEqual([
      { id: 'view:a', size: 'l' },
      { id: 'jobs', size: 'l' },
      { id: 'view:b', size: 'm' },
    ]);
    const hidden = st({ todayPage: page, todayViews, hide: ['@2', 'analyses'] });
    expect(layoutOf(hidden)?.map((w) => w.id)).toEqual(['jobs']);
  });
  it('keeps the tiles only of a widget that has tiles', () => {
    const page = {
      w: [
        { id: 'do', tiles: ['outs'] },
        { id: 'jobs', tiles: ['outs'] },
      ],
    };
    expect(layoutOf(st({ todayPage: page }))).toEqual([
      { id: 'do', size: 'm', tiles: ['outs'] },
      { id: 'jobs', size: 'l' },
    ]);
  });
});

describe('the job switches', () => {
  const jobs = [
    { key: 'a', kind: 'notes', urgent: true },
    { key: 'b', kind: 'notes' },
    { key: 'c', kind: 'seats', urgent: true },
    { key: 'd', kind: 'offices' },
  ];
  const page = { w: [], offJobs: ['notes', 'offices'] };
  const keys = (list: { key: string }[]) => list.map((j) => j.key);

  it('split the jobs; work another office waits for cannot be switched off', () => {
    const { shown, hidden } = splitJobs(jobs, page);
    expect([keys(shown), keys(hidden)]).toEqual([
      ['c', 'd'],
      ['a', 'b'],
    ]);
    expect(keys(splitJobs(jobs, null).shown)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('still say a hidden job that is urgent or for another office', () => {
    expect(keys(hiddenUrgent(jobs, page, true))).toEqual(['a']);
    expect(keys(hiddenUrgent(jobs, page, false))).toEqual(['a', 'c', 'd']);
    expect(hiddenUrgent(jobs, null, true)).toEqual([]);
  });
});

describe('the tiles of a stored page', () => {
  it('come in the chosen order, with no limit of four, without the closed and unknown ones', () => {
    const chosen = ['cduty', 'arms', 'later', 'guard', 'hkai', 'outs'];
    expect(chosenTileKeys(st(), 1, false, chosen)).toEqual(['cduty', 'arms', 'guard', 'hkai', 'outs']);
    expect(chosenTileKeys(st(), 1, true, chosen)).toEqual(['hkai', 'outs']);
    expect(chosenTileKeys(st({ hide: ['@2', 'outs'] }), 1, false, ['outs', 'guard'])).toEqual(['guard']);
  });
  it('with none chosen are the four of the page as always', () => {
    expect(chosenTileKeys(st(), 1, false)).toEqual(tileKeys(st(), 1, false));
    expect(tileKeys(st(), 1, false)).toHaveLength(4);
  });
});

describe('the registry', () => {
  it('has each id once', () => {
    const once = (ids: readonly string[]) => expect(new Set(ids).size).toBe(ids.length);
    once(WIDGETS.map((w) => w.id));
    once(JOB_KINDS.map((k) => k.id));
    WIDGETS.map((w) => once(w.tiles?.map((t) => t.key) ?? []));
    expect(WIDGETS.every((w) => w.sizes.includes(w.size) && viewIdOf(w.id) === null)).toBe(true);
    expect(viewIdOf(viewWidgetId('a'))).toBe('a');
    expect(JOB_KINDS.filter((k) => isKeepKind(k.id)).map((k) => k.id)).toEqual(['offices']);
  });
});

describe('another office shown read only', () => {
  it('has the layout of the own office, never the one of the copy', () => {
    const copy = { settings: { todayPage: { w: [{ id: 'moves' }] } } } as unknown as AppState;
    const own = { w: [{ id: 'jobs' }] };
    expect(scopedState(copy, { hide: [], todayPage: own }).settings.todayPage).toBe(own);
    expect(scopedState(copy, { hide: [] }).settings.todayPage).toBeUndefined();
  });
});
