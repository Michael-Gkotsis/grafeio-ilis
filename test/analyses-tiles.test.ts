// «Αναλύσεις» L25.12b: the small tiles: the default row, the changes of the row, the colour rule, the words under the number,
// the people grouped by reason, the editor draft and the ONE command that writes the row.
import { describe, expect, it } from 'vitest';
import type { AnaDef, MeasureDef, TileDef } from '../src/core/analytics/defs';
import { MEASURES } from '../src/core/analytics/measureCat';
import { runQuery } from '../src/core/analytics/query';
import type { Table } from '../src/core/analytics/types';
import {
  DEFAULT_TILES,
  dropTile,
  isSmall,
  nextTileId,
  putTile,
  shiftTile,
  smallTiles,
} from '../src/core/analytics/tiles';
import { apply } from '../src/shared/commands';
import type { Command } from '../src/core/commands/types';
import { answersOf, type Job } from '../src/renderer/pages/analyses/model/measureAsk';
import { blankDraft, draftOf, draftTile, limitNumber } from '../src/renderer/pages/analyses/model/tileDraft';
import { NO_PEOPLE, pressJob, pressView } from '../src/renderer/pages/analyses/model/tilePress';
import {
  shownColour,
  sinceWords,
  sparkOf,
  tileJobs,
  tileRange,
  tileShown,
} from '../src/renderer/pages/analyses/model/tileView';
import { fakeState } from './fixtures';

const TODAY = '2026-10-15';
const ctx = { today: TODAY, newId: () => 'u1' };
const applyCommand = (s: Parameters<typeof apply>[0], c: Command) => apply(s, c, ctx);
const byId = (id: string): MeasureDef => MEASURES.find((m) => m.id === id) as MeasureDef;
const tile = (p: Partial<TileDef> = {}): TileDef => ({
  id: 't1',
  kind: 'tile',
  measure: 'cat:absent',
  colour: 'dark',
  under: ['change', 'limit', 'spark'],
  press: 'people',
  where: ['analyses'],
  order: 1,
  ...p,
});
const big = (measure: string): TileDef => ({ ...tile({ id: 'f:' + measure, measure, order: 1 }), big: true });

describe('the row of small tiles', () => {
  it('shows the default row until something is stored: Δύναμη, Διαθέσιμοι, Κωλυόμενοι, Απόντες, in the tints of «Η Ίλη τώρα»', () => {
    const row = smallTiles([]);
    expect(row.map((t) => t.measure)).toEqual(['cat:total', 'cat:avail', 'cat:kol', 'cat:absent']);
    expect(row.map((t) => t.colour)).toEqual(['dark', 'ok', 'warn', 'bad']);
    expect(row.every((t) => !t.big && t.where[0] === 'analyses')).toBe(true);
    expect(DEFAULT_TILES.every((d) => MEASURES.some((m) => m.id === d.measure))).toBe(true);
  });
  it('a followed card (big) is not a small tile and never hides the default row', () => {
    const defs: AnaDef[] = [big('cat:avail')];
    expect(defs.some(isSmall)).toBe(false);
    expect(smallTiles(defs)).toHaveLength(4);
  });
  it('a stored small tile replaces the default row; put keeps the order and renumbers', () => {
    const defs: AnaDef[] = [tile({ id: 't2', order: 5 }), tile({ id: 't1', measure: 'cat:total', order: 2 })];
    expect(smallTiles(defs).map((t) => t.id)).toEqual(['t1', 't2']);
    const next = putTile(defs, tile({ id: 't9', measure: 'cat:kol' }));
    expect(next.map((t) => [t.id, t.order])).toEqual([
      ['t1', 1],
      ['t2', 2],
      ['t9', 3],
    ]);
    expect(putTile(defs, tile({ id: 't1', colour: 'bad' })).find((t) => t.id === 't1')?.colour).toBe('bad');
  });
  it('the first change writes the default row together with the change', () => {
    const next = putTile([], tile({ id: 't1', measure: 'cat:empty-seats' }));
    expect(next.map((t) => t.measure)).toEqual(['cat:total', 'cat:avail', 'cat:kol', 'cat:absent', 'cat:empty-seats']);
  });
  it('drop, shift and a new id', () => {
    const defs: AnaDef[] = [tile({ id: 't1', order: 1 }), tile({ id: 't2', order: 2 }), tile({ id: 't3', order: 3 })];
    expect(dropTile(defs, 't2').map((t) => t.id)).toEqual(['t1', 't3']);
    expect(shiftTile(defs, 't3', 'left').map((t) => t.id)).toEqual(['t1', 't3', 't2']);
    expect(shiftTile(defs, 't1', 'left').map((t) => t.id)).toEqual(['t1', 't2', 't3']);
    expect(nextTileId(defs)).toBe('t4');
    expect(nextTileId([])).toBe('t1');
  });
});

describe('the colour and the words under the number', () => {
  const max = { value: 20, side: 'max' } as const;
  it('a fixed colour is kept; «Με όριο» is ok inside, bad outside, warn with no value or no limit', () => {
    expect(shownColour('bad', 3, undefined)).toBe('bad');
    expect(shownColour('limit', 20, max)).toBe('ok');
    expect(shownColour('limit', 21, max)).toBe('bad');
    expect(shownColour('limit', 80, { value: 85, side: 'min' })).toBe('bad');
    expect(shownColour('limit', null, max)).toBe('warn');
    expect(shownColour('limit', 5, undefined)).toBe('warn');
  });
  it('says the change in words, with an arrow, never a bare number', () => {
    expect(sinceWords(2, '', 'χθες')).toBe('▲ 2 από χθες');
    expect(sinceWords(-3, '', 'χθες')).toBe('▼ 3 από χθες');
    expect(sinceWords(0, '', 'χθες')).toBe('ίδια με χθες');
    expect(sinceWords(-1, '%', 'χθες')).toBe('▼ 1 μονάδα από χθες');
    expect(sinceWords(4.5, '%', 'χθες')).toBe('▲ 4,5 μονάδες από χθες');
  });
  it('a per-day tile asks its last 30 days in one question; a period tile asks the month so far and a month before', () => {
    expect(tileRange(byId('cat:absent'), TODAY)).toEqual({ from: '2026-09-16', to: TODAY });
    expect(tileRange(byId('cat:duties'), TODAY)).toEqual({ from: '2026-10-01', to: TODAY });
    expect(tileJobs(byId('cat:absent'), TODAY, false)).toHaveLength(1);
    expect(tileJobs(byId('cat:avail'), TODAY, false)).toHaveLength(2);
    const roles = tileJobs(byId('cat:duties'), TODAY, false).map((j) => j.key.split('|').pop());
    expect(roles).toEqual(['main', 'cmp']);
  });
  it('shows the value of today, the change from yesterday, the limit and the tiny line', () => {
    const s = fakeState(16);
    const def = byId('cat:absent');
    const range = tileRange(def, TODAY);
    const jobs = tileJobs(def, TODAY, false);
    const got = new Map<string, Table | null>(jobs.map((j: Job) => [j.key, runQuery(s, j.query) as unknown as Table]));
    const a = answersOf(def, range, (k) => got.get(k));
    const shown = tileShown(tile({ limit: { value: 20, side: 'max' }, title: 'απόντες' }), def, a);
    expect(shown.ready).toBe(true);
    expect(shown.title).toBe('ΑΠΟΝΤΕΣ');
    expect(shown.value).not.toBeNull();
    expect(shown.under.at(-1)).toBe('όριο 20');
    expect(shown.spark?.points.split(' ').length).toBeGreaterThan(10);
    // the lines follow the ticks of the tile
    const bare = tileShown(tile({ under: [] }), def, a);
    expect(bare.under).toEqual([]);
    expect(bare.spark).toBeNull();
    // not answered yet: «…»
    expect(
      tileShown(
        tile(),
        def,
        answersOf(def, range, () => undefined),
      ).ready,
    ).toBe(false);
  });
  it('the tiny line uses the card scale: from 0, a percent to 100, the limit counts', () => {
    const pts = [10, 20, 15].map((v, i) => ({ key: 'k' + i, label: 'l' + i, v }));
    const plain = sparkOf(pts, '')!;
    const pct = sparkOf(pts, '%')!;
    expect(plain.end.y).toBeLessThan(pct.end.y); // 15 on a 0–20 scale is higher than 15 on 0–100
    expect(sparkOf(pts.slice(0, 1), '')).toBeNull();
    expect(sparkOf(pts, '', 100)!.limitY).not.toBeNull();
  });
});

describe('the people behind a tile', () => {
  const s = fakeState(16);
  const ids = s.people.slice(0, 3).map((p) => 'p:' + p.id);
  const table = (cols: string[], who: string[][]): Table =>
    ({
      cols: cols.map((c) => ({ key: c, label: c })),
      rows: [{ key: TODAY, label: TODAY }],
      cells: [who.map((w) => w.length)],
      ids: [who.map(() => [])],
      who: [who],
      rowTotals: [who.reduce((n, w) => n + w.length, 0)],
      colTotals: who.map((w) => w.length),
      total: 0,
      missing: [],
    }) as Table;
  const exits = byId('cat:exits');
  it('asks ONE question for today, split by the reason', () => {
    const j = pressJob(exits, TODAY)!;
    expect(j.query.range).toEqual({ from: TODAY, to: TODAY });
    expect(j.query.by?.map((d) => d.field)).toEqual(['day', 'type']);
  });
  it('a period measure asks the days of its tile, split by its reason, and groups the people by the ROWS', () => {
    const away = byId('cat:cadre-away');
    const j = pressJob(away, TODAY)!;
    expect(j.query.range).toEqual({ from: TODAY.slice(0, 8) + '01', to: TODAY });
    expect(j.query.by?.map((d) => d.field)).toEqual(['kind']);
    const t = {
      cols: [{ key: 'all', label: 'all' }],
      rows: [
        { key: 'Αναρρωτική', label: 'Αναρρωτική' },
        { key: 'ΕΥ', label: 'ΕΥ' },
      ],
      cells: [[2], [1]],
      ids: [[[]], [[]]],
      who: [[[ids[0], ids[1]]], [[ids[2]]]],
      rowTotals: [2, 1],
      colTotals: [3],
      total: 3,
      missing: [],
    } as unknown as Table;
    const v = pressView(away, t, s, 3, TODAY);
    expect(v.kind).toBe('people');
    if (v.kind !== 'people') return;
    expect(v.total).toBe(3);
    expect(v.days).toMatch(/^από 01\/\d\d ως \d\d\/\d\d$/);
    expect(v.groups.map((g) => [g.label, g.people.length])).toEqual([
      ['ΑΝΑΡΡΩΤΙΚΗ', 2],
      ['ΕΥ', 1],
    ]);
  });
  it('groups the people by reason, the biggest group first, headers in capitals', () => {
    const v = pressView(exits, table(['ΔΝ', 'κανονική'], [[ids[0]], [ids[1], ids[2]]]), s, 3);
    expect(v.kind).toBe('people');
    if (v.kind !== 'people') return;
    expect(v.total).toBe(3);
    expect(v.groups.map((g) => [g.label, g.people.length])).toEqual([
      ['ΚΑΝΟΝΙΚΗ', 2],
      ['ΔΝ', 1],
    ]);
  });
  it('a measure with no split is one group; a period measure and a number with no people say so', () => {
    const one = pressView(byId('cat:guards'), table(['Σύνολο'], [ids]), s, 3);
    expect(one.kind === 'people' && one.groups).toHaveLength(1);
    expect(pressView(byId('cat:duties'), undefined, s, 4).kind).toBe('wait');
    // a period measure with no person behind its rows (the papers, a metric) still says so
    const none = table(['Σύνολο'], [[]]);
    expect(pressView(byId('cat:papers'), none, s, 4, TODAY)).toEqual({ kind: 'none', words: NO_PEOPLE });
    expect(pressView(byId('cat:papers'), none, s, 0, TODAY)).toEqual({
      kind: 'none',
      words: 'Κανένα άτομο στο διάστημα.',
    });
    expect(pressView(exits, table(['ΔΝ'], [[]]), s, 5)).toEqual({ kind: 'none', words: NO_PEOPLE });
    expect(pressView(exits, table(['ΔΝ'], [[]]), s, 0)).toEqual({ kind: 'none', words: 'Κανένα άτομο σήμερα.' });
    expect(pressView(exits, undefined, s, null).kind).toBe('wait');
    expect(pressView(exits, null, s, null).kind).toBe('none');
  });
});

describe('the editor draft', () => {
  const def = byId('cat:absent');
  it('a new draft is dark with the change line and the page of the measure', () => {
    const d = blankDraft('cat:absent', def);
    const r = draftTile(d, def, 't1', 0);
    expect(r.ok && r.tile).toMatchObject({
      colour: 'dark',
      under: ['change'],
      press: 'measure',
      where: ['analyses'],
      order: 0,
    });
    expect(r.ok && 'title' in r.tile).toBe(false);
  });
  it('«Με όριο» needs a limit; the side follows the measure; a comma is a decimal point', () => {
    const d = { ...blankDraft('cat:absent', def), colour: 'limit' as const };
    expect(draftTile(d, def, 't1', 0)).toEqual({ ok: false, error: 'Γράψε το όριο για το χρώμα «Με όριο».' });
    const ok = draftTile({ ...d, limitValue: '20,5' }, def, 't1', 0);
    expect(ok.ok && ok.tile.limit).toEqual({ value: 20.5, side: 'max' });
    const avail = byId('cat:avail');
    const up = draftTile({ ...blankDraft('cat:avail', avail), colour: 'limit', limitValue: '85' }, avail, 't1', 0);
    expect(up.ok && up.tile.limit?.side).toBe('min');
    expect(limitNumber('abc')).toBeNull();
    expect(limitNumber(' 7 ')).toBe(7);
  });
  it('the three lines, the title and the press come back out of a stored tile', () => {
    const t = tile({ title: 'Οι απόντες', under: ['limit', 'spark'], limit: { value: 9, side: 'max' } });
    const d = draftOf(t, def);
    expect([d.change, d.limit, d.spark, d.limitValue, d.title]).toEqual([false, true, true, '9', 'Οι απόντες']);
    const back = draftTile(d, def, t.id, t.order);
    expect(back.ok && back.tile).toEqual(t);
  });
  it('a line «όριο» with no number and no limit on the measure is refused', () => {
    const d = { ...blankDraft('cat:absent', def), limit: true };
    expect(draftTile(d, def, 't1', 0).ok).toBe(false);
  });
});

describe('the command that writes the row', () => {
  const s0 = fakeState(16);
  it('setTile writes the default row and the new tile together: ONE command', () => {
    const row = putTile([], tile({ id: 't1', measure: 'cat:empty-seats', press: 'measure' }));
    const r = applyCommand(s0, { t: 'setTile', tiles: row, note: 'Νέο πλακίδιο: Κενές θέσεις' });
    expect(r.text).toBe('Νέο πλακίδιο: Κενές θέσεις');
    expect(smallTiles(r.state.anaDefs ?? []).map((t) => t.measure)).toEqual(row.map((t) => t.measure));
    expect((r.state.anaDefs ?? []).filter(isSmall)).toHaveLength(5);
  });
  it('keeps the followed cards, drops `big` from a tile, refuses a measure that does not exist', () => {
    const cards = [big('cat:avail')];
    const s1 = { ...s0, anaDefs: cards as AnaDef[] };
    const r = applyCommand(s1, { t: 'setTile', tiles: [{ ...tile(), big: true }], note: 'x' });
    expect(r.state.anaDefs?.filter((d) => d.kind === 'tile' && d.big)).toHaveLength(1);
    expect(r.state.anaDefs?.filter(isSmall)).toHaveLength(1);
    expect(() => applyCommand(s0, { t: 'setTile', tiles: [tile({ measure: 'd99' })], note: 'x' })).toThrow();
  });
  it('replaces the old small row and a later setFollow leaves the small row alone', () => {
    const a = applyCommand(s0, { t: 'setTile', tiles: [tile({ id: 't1' }), tile({ id: 't2', order: 2 })], note: 'x' });
    const b = applyCommand(a.state, { t: 'setTile', tiles: [tile({ id: 't3', order: 1 })], note: 'y' });
    expect(b.state.anaDefs?.map((d) => d.id)).toEqual(['t3']);
    const c = applyCommand(b.state, { t: 'setFollow', tiles: [big('cat:kol')], note: 'z' });
    expect(c.state.anaDefs?.filter(isSmall).map((d) => d.id)).toEqual(['t3']);
  });
  // the first-chunk rule of these commands (no engine, no catalogue) is checked by test/analytics-defs.test.ts
});
