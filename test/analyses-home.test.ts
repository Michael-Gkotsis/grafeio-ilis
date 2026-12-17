// «Αναλύσεις» L25.12a: the pure parts of «Δείκτες» and of the page of one measure.
// Covers: the followed set (default, star, move, limit, ONE command), the words of a card and of the page, the limit
// choices, «Γιατί / Πού άλλαξε», and the honesty rules (one scale for the small and the big chart, a percent axis 0–100,
// the last value with its day, an empty answer is «Χωρίς στοιχεία»).
import { describe, expect, it } from 'vitest';
import { readDefs, type AnaDef, type MeasureDef, type TileDef } from '../src/core/analytics/defs';
import { DEFAULT_FOLLOW, followed, hasStored, moveFollow, setLimit, toggleFollow } from '../src/core/analytics/follow';
import { MEASURES } from '../src/core/analytics/measureCat';
import { measureById } from '../src/core/analytics/measureUse';
import { SOURCES, fieldIn } from '../src/core/analytics/sources';
import type { Table } from '../src/core/analytics/types';
import { handleAnaDef } from '../src/core/commands/handlers/anaDefs';
import { lineDomain } from '../src/renderer/shared/ui/charts';
import { cardChart } from '../src/renderer/pages/analyses/model/cardChart';
import {
  answersOf,
  cardJobs,
  factsFrom,
  jobKey,
  monthsIn,
  pageJobs,
  splitFieldOf,
} from '../src/renderer/pages/analyses/model/measureAsk';
import { pageData } from '../src/renderer/pages/analyses/model/measurePage';
import { groupHeading, measureGroups, shownItems } from '../src/renderer/pages/analyses/model/measureList';
import {
  breaks,
  changeLine,
  changeOf,
  contextLine,
  deltaRows,
  domainOf,
  infoSentence,
  lastLabel,
  limitChoices,
  limitSentence,
  pointsOf,
  rowsSnapshot,
  sinceFirst,
  snapshot,
  spanOf,
  tone,
  totalOf,
  unitWord,
} from '../src/renderer/pages/analyses/model/measureView';
import { fakeState } from './fixtures';

const cat = (slug: string): MeasureDef => measureById('cat:' + slug, []) as MeasureDef;
const RANGE = { from: '2026-12-01', to: '2026-12-15' };

/** A table with one column and one row for each day (`days` = [key, value]). */
function byDay(days: [string, number][], cols: [string, string][] = [['', 'Σύνολο']], cells?: number[][]): Table {
  const rows = days.map(([key]) => ({ key, label: key.slice(8, 10) + '/' + key.slice(5, 7) + '/' + key.slice(0, 4) }));
  const c = cells ?? days.map(([, v]) => [v]);
  return {
    cols: cols.map(([key, label]) => ({ key, label })),
    rows,
    cells: c,
    ids: c.map((r) => r.map((v) => (v ? ['x'] : []))),
    who: c.map((r) => r.map(() => [])),
    rowTotals: c.map((r) => r.reduce((a, b) => a + b, 0)),
    colTotals: [],
    total: c.flat().reduce((a, b) => a + b, 0),
    missing: [],
  };
}
const days = (n: number, f: (i: number) => number): [string, number][] =>
  Array.from({ length: n }, (_, i) => ['2026-12-' + String(i + 1).padStart(2, '0'), f(i)]);

describe('the followed measures', () => {
  it('the default set points at measures of the catalogue and is not stored', () => {
    expect(DEFAULT_FOLLOW).toHaveLength(6);
    for (const id of DEFAULT_FOLLOW) expect(MEASURES.some((m) => m.id === id)).toBe(true);
    expect(hasStored([])).toBe(false);
    expect(followed([]).map((t) => t.measure)).toEqual([...DEFAULT_FOLLOW]);
    expect(followed([]).every((t) => t.big === true && t.where.includes('analyses'))).toBe(true);
  });
  it('a star on a measure adds it last; on a followed one removes it; the whole default set is in the new list', () => {
    const added = toggleFollow([], 'cat:total');
    expect(added.map((t) => t.measure)).toEqual([...DEFAULT_FOLLOW, 'cat:total']);
    expect(added.map((t) => t.order)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(toggleFollow([], 'cat:avail').map((t) => t.measure)).toEqual(DEFAULT_FOLLOW.slice(1));
  });
  it('move swaps two places; the first cannot go up; a limit goes on the tile of that measure only', () => {
    expect(moveFollow([], 'cat:absent', 'up').map((t) => t.measure)[0]).toBe('cat:absent');
    expect(moveFollow([], 'cat:avail', 'up').map((t) => t.measure)).toEqual([...DEFAULT_FOLLOW]);
    const lim = setLimit([], 'cat:avail', { value: 85, side: 'min' });
    expect(lim[0].limit).toEqual({ value: 85, side: 'min' });
    expect(lim.slice(1).every((t) => t.limit === undefined)).toBe(true);
    expect(setLimit(lim, 'cat:avail', undefined)[0].limit).toBeUndefined();
  });
  it('a stored list wins over the default and is read in order', () => {
    const tiles = toggleFollow([], 'cat:avail');
    expect(hasStored(tiles)).toBe(true);
    expect(followed(tiles).map((t) => t.measure)).toEqual(DEFAULT_FOLLOW.slice(1));
  });
  it('readDefs keeps `big` and `limit` of a tile and drops a bad limit', () => {
    const t = { ...toggleFollow([], 'cat:total')[6], limit: { value: 3, side: 'max' } };
    const [back] = readDefs([t]) as TileDef[];
    expect(back.big).toBe(true);
    expect(back.limit).toEqual({ value: 3, side: 'max' });
    expect((readDefs([{ ...t, limit: { value: 'x', side: 'max' } }])[0] as TileDef).limit).toBeUndefined();
  });
});

describe('the command setFollow', () => {
  const s = fakeState(4);
  it('writes the default set and the change in ONE command, and keeps every other definition', () => {
    const small: TileDef = {
      id: 'tile-1',
      kind: 'tile',
      measure: 'cat:total',
      colour: 'dark',
      under: [],
      press: 'measure',
      where: ['today'],
      order: 1,
    };
    const withSmall = { ...s, anaDefs: [small] };
    const r = handleAnaDef(withSmall, {
      t: 'setFollow',
      tiles: toggleFollow(withSmall.anaDefs, 'cat:total'),
      note: 'Παρακολούθηση: Δύναμη',
    });
    const defs = r.state.anaDefs as AnaDef[];
    expect(defs.filter((d) => d.kind === 'tile' && d.big)).toHaveLength(7);
    expect(defs.find((d) => d.id === 'tile-1')).toEqual(small);
    expect(r.text).toBe('Παρακολούθηση: Δύναμη');
    expect(r.files).toEqual([]);
  });
  it('replaces the followed tiles, never doubles them, and refuses a measure that does not exist', () => {
    const first = handleAnaDef(s, { t: 'setFollow', tiles: toggleFollow([], 'cat:total'), note: 'x' }).state;
    const second = handleAnaDef(first, {
      t: 'setFollow',
      tiles: toggleFollow(first.anaDefs ?? [], 'cat:avail'),
      note: 'y',
    }).state;
    expect((second.anaDefs ?? []).filter((d) => d.kind === 'tile')).toHaveLength(6);
    const bad: TileDef = { ...toggleFollow([], 'cat:total')[0], measure: 'dnope' };
    expect(() => handleAnaDef(s, { t: 'setFollow', tiles: [bad], note: 'z' })).toThrow();
  });
});

describe('the catalogue «why»', () => {
  it('every `why` is a field of the SAME base source', () => {
    for (const m of MEASURES.filter((x) => x.why))
      expect(fieldIn(SOURCES[m.base.source], m.why as string), m.id).toBeDefined();
  });
  it('a measure with a share has no why (a change of a share cannot be added up by reason)', () => {
    expect(MEASURES.filter((m) => m.partOf && m.why)).toEqual([]);
  });
});

describe('the questions of a card and of the page', () => {
  it('a per-day card asks 1 question (2 with a share); a per-period card asks the days before and a chart', () => {
    expect(cardJobs(cat('absent'), RANGE, false)).toHaveLength(1);
    expect(cardJobs(cat('avail'), RANGE, false)).toHaveLength(2);
    expect(cardJobs(cat('leave-days'), RANGE, false).map((j) => j.key.split('|').pop())).toEqual([
      'main',
      'cmp',
      'split',
    ]);
    const months = cardJobs(cat('leave-days'), { from: '2026-10-01', to: '2026-12-15' }, false);
    expect(months.map((j) => j.key.split('|').pop())).toEqual(['main', 'cmp', 'months']);
    expect(monthsIn({ from: '2026-10-01', to: '2026-12-15' })).toBe(3);
  });
  it('the page asks the card questions again with the same keys, so the kept answers are reused', () => {
    const card = cardJobs(cat('avail'), RANGE, false).map((j) => j.key);
    const page = pageJobs(cat('avail'), RANGE, false, true).map((j) => j.key);
    for (const k of card) expect(page).toContain(k);
    expect(page).toContain(jobKey(cat('avail'), RANGE, 'cmp'));
    expect(pageJobs(cat('avail'), RANGE, false, false).map((j) => j.key)).not.toContain(
      jobKey(cat('avail'), RANGE, 'cmp'),
    );
  });
  it('in «Όλη η Μονάδα» the bars split by office when the source has the field', () => {
    expect(splitFieldOf(cat('duties'), true)).toBe('office');
    expect(splitFieldOf(cat('avail'), true)).toBeUndefined();
    expect(splitFieldOf(cat('duties'), false)).toBe('room');
  });
  it('the left list groups, writes the group in capitals and finds a measure by a word without accents', () => {
    expect(measureGroups([], '')[0].label).toBe('ΔΥΝΑΜΗ');
    const found = measureGroups([], 'διαθεσιμοι').flatMap((g) => g.items.map((m) => m.id));
    expect(found).toContain('cat:avail');
    expect(measureGroups([], 'zzzzqq')).toEqual([]);
  });
  it('a closed group shows only the followed and open measures, an open group all, a search all matches; the order stays', () => {
    const g = measureGroups([], '')[0];
    expect(g.items.length).toBeGreaterThan(2);
    const [a, b, c] = g.items.map((m) => m.id);
    expect(shownItems(g, false, () => false, false)).toEqual([]);
    expect(shownItems(g, false, (id) => id === c || id === a, false).map((m) => m.id)).toEqual([a, c]);
    expect(shownItems(g, true, () => false, false).map((m) => m.id)).toEqual(g.items.map((m) => m.id));
    expect(shownItems(g, false, () => false, true)).toEqual(g.items);
    expect(b).toBeDefined();
    expect(groupHeading(g)).toBe(g.label + ' (' + g.items.length + ')');
  });
  it('the period is «Αυτός ο μήνας» when the param is missing or wrong', () => {
    expect(spanOf(undefined)).toBe('month');
    expect(spanOf('nope')).toBe('month');
    expect(spanOf('week')).toBe('week');
  });
});

describe('the words of a card', () => {
  it('the change says the arrow, the number and where from; a percent says «μονάδες»', () => {
    expect(changeOf(162, 154, '01/12', '').words).toBe('▼ 8 από 01/12');
    expect(changeOf(91, 87, '01/12', '%').words).toBe('▼ 4 μονάδες από 01/12');
    expect(changeOf(5, 5, '01/12', '').words).toBe('χωρίς αλλαγή');
  });
  it('better is ok, worse is bad, a measure with no good side is plain', () => {
    expect(tone('up', 3)).toBe('ok');
    expect(tone('up', -3)).toBe('bad');
    expect(tone('down', -3)).toBe('ok');
    expect(tone('down', 3)).toBe('bad');
    expect(tone('mid', 3)).toBe('mid');
    expect(tone('down', 0)).toBe('mid');
  });
  it('a per-day measure shows the last day; the change is from the first day', () => {
    const f = factsFrom(cat('absent'), RANGE, { main: byDay(days(15, (i) => 14 + i)) });
    expect(f.value).toBe(28);
    expect(changeLine(f)?.words).toBe('▲ 14 από 01/12');
    expect(changeLine(f)?.tone).toBe('bad');
  });
  it('a per-period measure shows the total and the change from the same days before', () => {
    const main = byDay([['', 48]]);
    const f = factsFrom(cat('leave-days'), RANGE, { main, cmp: byDay([['', 36]]) });
    expect(f.value).toBe(48);
    expect(changeLine(f)?.words).toBe('▲ 12 από 01/11–15/11');
  });
  it('a share is main ÷ part × 100 for each day; a day with no part is left out', () => {
    const main = byDay([
      ['2026-12-01', 162],
      ['2026-12-02', 160],
      ['2026-12-03', 154],
    ]);
    const part = byDay([
      ['2026-12-01', 180],
      ['2026-12-03', 178],
    ]);
    expect(pointsOf(main, part).map((p) => p.v)).toEqual([90, 86.5]);
    expect(totalOf(byDay([['', 154]]), byDay([['', 178]]))).toBe(86.5);
    expect(totalOf(byDay([['', 154]]), byDay([['', 0]]))).toBeNull();
  });
  it('the line of context says «154 από 178 άτομα · όριο σου 85%»', () => {
    const avail = cat('avail');
    const f = factsFrom(avail, RANGE, { main: byDay(days(3, () => 154)), part: byDay(days(3, () => 178)) });
    expect(contextLine(f, { value: 85, side: 'min' }, 154, 178)).toBe('154 από 178 άτομα · όριο σου 85%');
  });
  it('the unit at the right says what is counted', () => {
    expect(unitWord(cat('avail'))).toBe('% της δύναμης');
    expect(unitWord(cat('absent'))).toBe('άτομα');
    expect(unitWord(cat('leave-days'))).toBe('μέρες, σύνολο διαστήματος');
    expect(unitWord(cat('empty-seats'))).toBe('θέσεις');
    expect(unitWord(cat('cadre-away'))).toBe('στελέχη, σύνολο διαστήματος');
  });
});

describe('the sentence, the limit and the change by group', () => {
  it('the blue sentence says the start, the end, the days and the limit', () => {
    const f = factsFrom(cat('absent'), RANGE, { main: byDay(days(15, (i) => (i === 0 ? 162 : 154))) });
    expect(infoSentence(f, { value: 85, side: 'max' })).toBe(
      'Από 162 σε 154 άτομα σε 15 μέρες. Είναι πάνω από το όριο 85.',
    );
    const pct = factsFrom(cat('avail'), RANGE, {
      main: byDay(days(15, (i) => (i === 0 ? 178 : 169))),
      part: byDay(days(15, () => 178)),
    });
    // both ends carry the unit: «Από 100% σε 95%», never «Από 100 σε 95%»
    expect(infoSentence(pct, undefined)).toBe('Από 100% σε 94,9% σε 15 μέρες.');
    expect(limitSentence(85, { value: 85, side: 'min' }, '%')).toBe('Είναι ακριβώς στο όριο 85%.');
    expect(limitSentence(80, { value: 85, side: 'min' }, '%')).toBe('Είναι κάτω από το όριο 85%.');
    expect(breaks(80, { value: 85, side: 'min' })).toBe(true);
    expect(breaks(90, { value: 85, side: 'min' })).toBe(false);
    expect(breaks(90, { value: 85, side: 'max' })).toBe(true);
    expect(breaks(90, undefined)).toBe(false);
  });
  it('no answer says «Χωρίς στοιχεία», never a number', () => {
    const f = factsFrom(cat('absent'), RANGE, { main: byDay([]) });
    expect(f.value).toBeNull();
    expect(infoSentence(f, undefined)).toBe('Χωρίς στοιχεία για αυτή την περίοδο.');
    expect(contextLine(f, undefined, null, null)).toBe('Χωρίς στοιχεία');
    expect(changeLine(f)).toBeNull();
    expect(cardChart(cat('absent'), f, {}).kind).toBe('none');
  });
  it('the «Όριο» select offers round numbers near the value, always with the stored one', () => {
    expect(limitChoices(87, '%')).toEqual([75, 80, 85, 90, 95]);
    expect(limitChoices(98, '%')).toEqual([90, 95, 100]);
    expect(limitChoices(24, '')).toEqual([20, 22, 24, 26, 28]);
    expect(limitChoices(87, '%', 60)).toContain(60);
    expect(limitChoices(null, '%').length).toBeGreaterThan(2);
  });
  it('the change by group is the biggest move first and leaves out what did not move', () => {
    const t = byDay(
      days(3, () => 0),
      [
        ['a', 'Κανονική άδεια'],
        ['b', 'Νοσοκομείο'],
        ['c', 'Ποινή'],
      ],
      [
        [0, 0, 0],
        [1, 1, 0],
        [5, 2, 0],
      ],
    );
    expect(deltaRows(snapshot(t, 0), snapshot(t, 2)).map((r) => [r.label, r.d])).toEqual([
      ['Κανονική άδεια', 5],
      ['Νοσοκομείο', 2],
    ]);
    const cur = byDay(
      [
        ['x', 0],
        ['y', 0],
      ],
      [['', '']],
      [[7], [3]],
    );
    const old = byDay(
      [
        ['x', 0],
        ['y', 0],
      ],
      [['', '']],
      [[4], [3]],
    );
    expect(deltaRows(rowsSnapshot(old), rowsSnapshot(cur)).map((r) => r.d)).toEqual([3]);
  });
  it('the signed columns are the change from the first day', () => {
    expect(
      sinceFirst(
        pointsOf(
          byDay([
            ['2026-12-01', 10],
            ['2026-12-02', 8],
            ['2026-12-03', 12],
          ]),
        ),
      ).map((p) => p.v),
    ).toEqual([0, -2, 2]);
  });
});

describe('the honesty rules', () => {
  const avail = cat('avail');
  const main = byDay(days(15, (i) => 162 - Math.floor(i / 2)));
  const part = byDay(days(15, () => 178));
  const f = factsFrom(avail, RANGE, { main, part });
  it('the small chart and the big one use the SAME scale function', () => {
    const values = f.points.map((p) => p.v);
    const small = cardChart(avail, f, { main, part }, 85);
    if (small.kind !== 'line') throw new Error('a line was expected');
    const dom = lineDomain([...values, 85], '%');
    expect(small.ticks.map((t) => t.text)).toEqual(dom.ticks.map((t) => String(t) + (t === dom.max ? '%' : '')));
    expect(domainOf(values, '%', 85).max).toBe(dom.max);
  });
  it('a percent axis is 0–100, and goes higher only when a value is above 100', () => {
    expect(domainOf([86, 90], '%').max).toBe(100);
    expect(domainOf([86, 90], '%').ticks[0]).toBe(0);
    expect(domainOf([86, 130], '%').max).toBeGreaterThan(100);
    expect(domainOf([5, 20], '').ticks[0]).toBe(0);
  });
  it('the last value is written with its day, never as «Σύνολο»', () => {
    const last = f.points[f.points.length - 1];
    expect(lastLabel(last, '%')).toBe('15/12: 86,5%'.replace('86,5', String(last.v).replace('.', ',')));
    const small = cardChart(avail, f, { main, part });
    expect(small.kind === 'line' && small.last.startsWith('15/12: ')).toBe(true);
    expect(JSON.stringify(small)).not.toContain('Σύνολο');
  });
  it('the page: the compare line has the same length as the days, the compare can be off, the share has no «why»', () => {
    const cmp = byDay(days(15, () => 170));
    const a = { main, part, cmp, cmpPart: part };
    const on = pageData(avail, RANGE, a, { all: false, compare: true });
    expect(on.compare).toHaveLength(15);
    expect(pageData(avail, RANGE, a, { all: false, compare: false }).compare).toBeNull();
    expect(on.why).toBeNull();
    expect(on.since).toHaveLength(15);
  });
  it('a per-day measure with a reason field shows «Γιατί άλλαξε»; with only a split it shows «Πού άλλαξε»', () => {
    const t = byDay(
      days(2, () => 0),
      [
        ['a', 'Έξοδος'],
        ['b', 'ΔΝ'],
      ],
      [
        [2, 1],
        [4, 1],
      ],
    );
    const exits = pageData(
      cat('exits'),
      RANGE,
      { main: byDay(days(2, () => 3)), why: t },
      { all: false, compare: false },
    );
    expect(exits.why?.title).toBe('Γιατί άλλαξε');
    expect(exits.why?.rows.map((r) => r.d)).toEqual([2]);
    const duties = pageData(
      cat('duties'),
      RANGE,
      {
        main: byDay([['', 9]]),
        why: byDay(
          [
            ['x', 0],
            ['y', 0],
          ],
          [['', '']],
          [[1], [4]],
        ),
      },
      { all: false, compare: false },
    );
    expect(duties.why?.title).toBe('Πού άλλαξε');
  });
  it('the bars of a share are on 0–100 and the ones under the limit are marked', () => {
    const split = byDay(
      [['2026-12-15', 0]],
      [
        ['1', 'Θ1'],
        ['2', 'Θ7'],
      ],
      [[93, 79]],
    );
    const splitPart = byDay(
      [['2026-12-15', 0]],
      [
        ['1', 'Θ1'],
        ['2', 'Θ7'],
      ],
      [[100, 100]],
    );
    const d = pageData(
      { ...avail, limit: { value: 85, side: 'min' }, splits: ['room'] },
      RANGE,
      { main, part, split, splitPart },
      { all: false, compare: false },
    );
    expect(d.split?.bars.map((b) => [b.label, b.pct, b.low])).toEqual([
      ['Θ1', 93, false],
      ['Θ7', 79, true],
    ]);
    expect(d.split?.sub).toContain('0–100%');
  });
  it('answersOf finds the tables by the keys of the jobs', () => {
    const kept = new Map([[jobKey(avail, RANGE, 'main'), main]]);
    const a = answersOf(avail, RANGE, (k) => kept.get(k));
    expect(a.main).toBe(main);
    expect(a.part).toBeUndefined();
    expect(factsFrom(avail, RANGE, a).ready).toBe(false);
  });
});
