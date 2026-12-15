// L25.9: the small pictures of the gallery say the same as the opened chart.
//
// Purpose: behavior tests: ONE y domain for the small line and `LineChart` (`lineDomain`), the change in words, the
//   month map of a `chart: 'map'` question, the field name on a yes/no group, and the words of an empty card.
// Does NOT: draw (analyses-screen.test.ts) or check the engine (analytics-*.test.ts).
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import { READY, questionQuery } from '../src/core/analytics/questions';
import type { AppState } from '../src/core/model/state';
import { LINE_BOTTOM, changeNote, linePoints, miniOf } from '../src/renderer/pages/analyses/model/gallery';
import { MiniPic } from '../src/renderer/pages/analyses/ui/MiniPic';
import { LineChart, lineDomain } from '../src/renderer/shared/ui/charts';
import { benchState } from '../bench/state';

const TODAY = '2026-12-15';
let state: AppState;
beforeAll(() => {
  state = benchState({ n: 40, days: 60, fut: 0, end: TODAY });
}, 120_000);

const table = (labels: string[], totals: number[]) => ({
  ok: true as const,
  rows: labels.map((l) => ({ key: l, label: l })),
  cols: [{ key: '', label: 'Σύνολο' }],
  cells: totals.map((t) => [t]),
  ids: totals.map(() => [['a']]),
  who: totals.map(() => [[]]),
  rowTotals: totals,
  colTotals: [totals.reduce((a, b) => a + b, 0)],
  total: totals.reduce((a, b) => a + b, 0),
  missing: [],
});
const byId = (id: string) => {
  const q = READY.find((x) => x.id === id);
  if (!q) throw new Error(id);
  return q;
};

describe('one scale for the small line and the big chart', () => {
  it('every ready question: the small line uses the domain of lineDomain, with the unit of the question', () => {
    for (const q of READY) {
      const r = runQuery(state, questionQuery(q, TODAY));
      const m = miniOf(q, r);
      if (m.kind !== 'line' || !r.ok) continue;
      const pct = q.query.measure.kind.startsWith('share') ? '%' : '';
      const dom = lineDomain(r.rowTotals, pct);
      expect(dom.min).toBe(0);
      const ys = m.points.split(' ').map((p) => +p.split(',')[1]);
      const want = linePoints(r.rowTotals, pct);
      expect(m.points).toBe(want.points);
      expect(m.base).toBe(LINE_BOTTOM);
      // the biggest value sits at the height its share of the domain gives
      const top = Math.max(...r.rowTotals);
      const y = ys[r.rowTotals.indexOf(top)];
      expect(y).toBeCloseTo(LINE_BOTTOM - (top / dom.max) * (LINE_BOTTOM - 8), 0);
    }
  });
  it('a percent unit is 0–100; 162 to 154 stays near the top of 0–200', () => {
    expect(lineDomain([30, 40], '%').max).toBe(100);
    expect(lineDomain([162, 154]).max).toBe(200);
    const l = linePoints([162, 154]);
    const ys = l.points.split(' ').map((p) => +p.split(',')[1]);
    const height = LINE_BOTTOM - 8;
    expect((LINE_BOTTOM - ys[1]) / height).toBeCloseTo(154 / 200, 1);
    expect(ys[0] - ys[1]).toBeLessThan(height * 0.1); // a small fall, not a cliff
    expect(l.base).toBe(LINE_BOTTOM);
  });
});

describe('the change in words', () => {
  it('says the last value with its day and the change from the first point', () => {
    expect(changeNote(['01/12', '15/12'], [162, 154])).toBe('15/12: 154 · ▼ 8 από 01/12');
    expect(changeNote(['01/12', '15/12'], [150, 154])).toBe('15/12: 154 · ▲ 4 από 01/12');
    expect(changeNote(['01/12', '15/12'], [154, 154])).toBe('15/12: 154 · χωρίς αλλαγή');
    expect(changeNote(['01/12/2026', '15/12/2026'], [162, 154])).toBe('15/12: 154 · ▼ 8 από 01/12');
  });
  it('a line card carries the note', () => {
    const m = miniOf(byId('force-avail'), table(['2026-12-01', '2026-12-15'], [162, 154]));
    expect(m.kind).toBe('line');
    if (m.kind === 'line') expect(m.note).toBe('2026-12-15: 154 · ▼ 8 από 2026-12-01');
  });
});

describe('a month map, a field name and empty words', () => {
  it('a question that asks chart «map» gets a month map, empty days blank', () => {
    const q = byId('duty-empty');
    expect(q.chart).toBe('map');
    const m = miniOf(q, table(['2026-12-03', '2026-12-04', '2026-12-10'], [1, 5, 9]));
    expect(m.kind).toBe('map');
    if (m.kind !== 'map') return;
    expect(m.days).toHaveLength(31);
    expect(m.first).toBe(1); // 1 Dec 2026 is a Tuesday
    expect(m.days[0].step).toBeNull();
    expect(m.days[2].step).toBe(0);
    expect(m.days[9].step).toBe(4);
  });
  it('every «map» question draws a map on the bench state when it has day rows', () => {
    for (const q of READY.filter((x) => x.chart === 'map')) {
      const m = miniOf(q, runQuery(state, questionQuery(q, TODAY)));
      expect(['map', 'none']).toContain(m.kind);
    }
  });
  it('a yes/no group puts the name of the field before the answer', () => {
    const q = byId('duty-armed');
    const m = miniOf(q, {
      ...table(['Όχι', 'Ναι'], [167, 135]),
      rows: [
        { key: 'false', label: 'Όχι' },
        { key: 'true', label: 'Ναι' },
      ],
    });
    expect(m.kind).toBe('bars');
    if (m.kind === 'bars') expect(m.rows.map((r) => r.label)).toEqual(['Ένοπλη: Όχι', 'Ένοπλη: Ναι']);
  });
});

describe('drawn', () => {
  it('an empty card says «Χωρίς στοιχεία» and a line card draws its base line and note', () => {
    expect(renderToStaticMarkup(h(MiniPic, { mini: { kind: 'none' } }))).toContain('Χωρίς στοιχεία</div>');
    const m = miniOf(byId('force-avail'), table(['01/12', '15/12'], [162, 154]));
    const out = renderToStaticMarkup(h(MiniPic, { mini: m }));
    expect(out).toContain('an__mini-base');
    expect(out).toContain('15/12: 154 · ▼ 8 από 01/12');
  });
  it('a month map draws one box for each day', () => {
    const m = miniOf(byId('duty-empty'), table(['2026-12-03', '2026-12-10'], [1, 9]));
    expect((renderToStaticMarkup(h(MiniPic, { mini: m })).match(/an__mini-day/g) ?? []).length).toBe(31 + 2);
  });
  it('the end label of the big line says the day when asked, else the series name', () => {
    const props = { labels: ['01/12', '15/12'], series: [{ key: '__all', name: 'Σύνολο', values: [162, 154] }] };
    expect(renderToStaticMarkup(h(LineChart, { ...props, endDay: true }))).toContain('15/12:');
    expect(renderToStaticMarkup(h(LineChart, props))).toContain('Σύνολο <');
  });
});
