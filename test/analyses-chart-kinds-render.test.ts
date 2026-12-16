// «Αναλύσεις» L25.15: the new charts of the kit and `MoreChart` on an empty table, one value and big data: each draws ONE
// `svg.chart__svg` (the Excel takes its PNG from it), no NaN anywhere, the percent is written, the axis says where it starts.
import { createElement as h, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Query, Table } from '../src/core/analytics/types';
import { distOf } from '../src/renderer/pages/analyses/model/dist';
import { MoreChart } from '../src/renderer/pages/analyses/ui/MoreCharts';
import { ColumnChart, DotPlot, PieChart } from '../src/renderer/shared/ui/charts';

const html = (el: ReactElement) => renderToStaticMarkup(el);
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const sane = (s: string) => {
  expect(s).not.toMatch(/NaN|Infinity|undefined/);
  expect(s).not.toMatch(/#[0-9a-f]{3,8}\b/i);
};
const svgs = (s: string) => count(s, /<svg[^>]*class="chart__svg"/g);
const Q: Query = { source: 'duties', range: { from: '2026-12-01', to: '2026-12-15' }, measure: { kind: 'count' } };
const table = (rows: string[], cols: string[], cells: number[][]): Table => ({
  cols: cols.map((c) => ({ key: c, label: c })),
  rows: rows.map((r) => ({ key: r, label: r })),
  cells,
  ids: [],
  who: [],
  rowTotals: cells.map((r) => r.reduce((a, b) => a + b, 0)),
  colTotals: [],
  total: cells.flat().reduce((a, b) => a + b, 0),
  missing: [],
});
const many = (n: number) => Array.from({ length: n }, (_, i) => 'R' + i);
const props = { q: Q, title: 'T', sub: 'S', unit: 'στρατιώτες', onCell: () => {}, near: false, onNear: () => {} };

describe('PieChart', () => {
  const part = (v: number, i: number) => ({ key: 'k' + i, label: 'Θ' + i, value: v });
  it('writes the name and the percent at each slice, one svg, the same numbers in the table', () => {
    const s = html(
      h(PieChart, { parts: [part(70, 1), part(30, 2)], title: 'Ένοπλοι', unit: 'στρατιώτες', onPick: () => {} }),
    );
    expect(svgs(s)).toBe(1);
    expect(count(s, /class="chart__slice/g)).toBe(2);
    expect(s).toContain('Θ1 70%');
    expect(s).toContain('Θ2 30%');
    expect(count(s, /class="chart__mark"/g)).toBe(2);
    sane(s);
    const t = html(h(PieChart, { parts: [part(70, 1), part(30, 2)], initialTable: true }));
    expect(t).toContain('70%');
    expect(t).not.toContain('<svg');
  });
  it('empty, one part, five parts and a zero part', () => {
    expect(svgs(html(h(PieChart, { parts: [] })))).toBe(1);
    expect(count(html(h(PieChart, { parts: [] })), /chart__slice/g)).toBe(0);
    const one = html(h(PieChart, { parts: [part(5, 1)] }));
    expect(one).toContain('Θ1 100%');
    sane(one);
    const five = html(h(PieChart, { parts: [1, 2, 3, 4, 5].map((v, i) => part(v, i)) }));
    expect(count(five, /class="chart__slice/g)).toBe(5);
    expect(five).toContain('chart-cx');
    sane(five);
    expect(count(html(h(PieChart, { parts: [part(0, 1), part(4, 2)] })), /class="chart__slice/g)).toBe(1);
  });
});

describe('DotPlot', () => {
  const rows = [
    { key: 'a', label: 'Θ1', before: 91, now: 87 },
    { key: 'b', label: 'Θ2', before: 84, now: 88 },
  ];
  it('starts from 0 by default; near values write «από X» in the axis and a note', () => {
    const s = html(h(DotPlot, { rows, beforeName: 'Σεπ', nowName: 'Δεκ', unit: '%' }));
    expect(svgs(s)).toBe(1);
    expect(s).not.toContain('από');
    expect(s).toContain('>0%<');
    expect(count(s, /class="chart__link"/g)).toBe(2);
    expect(count(s, /<circle class="chart__dot/g)).toBe(4);
    const n = html(h(DotPlot, { rows, beforeName: 'Σεπ', nowName: 'Δεκ', unit: '%', near: true }));
    expect(n).toMatch(/από \d+%/);
    expect(n).toContain('όχι από 0');
    sane(n);
  });
  it('empty, one value, a row with no value, 60 rows', () => {
    expect(svgs(html(h(DotPlot, { rows: [], beforeName: 'a', nowName: 'b' })))).toBe(1);
    sane(html(h(DotPlot, { rows: [], beforeName: 'a', nowName: 'b', near: true })));
    const one = html(
      h(DotPlot, { rows: [{ key: 'a', label: 'Θ1', before: 5, now: 5 }], beforeName: 'a', nowName: 'b', near: true }),
    );
    sane(one);
    const half = html(
      h(DotPlot, { rows: [{ key: 'a', label: 'Θ1', before: null, now: 5 }], beforeName: 'a', nowName: 'b' }),
    );
    expect(count(half, /class="chart__link"/g)).toBe(0);
    const big = html(
      h(DotPlot, {
        rows: many(60).map((r, i) => ({ key: r, label: r, before: i, now: i * 2 })),
        beforeName: 'a',
        nowName: 'b',
      }),
    );
    expect(count(big, /class="chart__mark"/g)).toBe(120);
    sane(big);
  });
});

describe('ColumnChart in 100% mode', () => {
  const series = [
    { key: 'a', name: 'Ένοπλοι', values: [3, 0, 10] },
    { key: 'b', name: 'Άοπλοι', values: [1, 0, 10] },
  ];
  it('every column is 100%: the axis says %, the note, the tooltip words carry the share and the number', () => {
    const s = html(h(ColumnChart, { categories: ['Θ1', 'Θ2', 'Θ3'], series, percent: true, unit: 'άτομα' }));
    expect(svgs(s)).toBe(1);
    expect(s).toContain('>100%<');
    expect(s).toContain('Ποσοστά, όχι άτομα');
    expect(s).toContain('Ένοπλοι: 75% (3 άτομα)');
    expect(s).toContain('Άοπλοι: 50% (10 άτομα)');
    sane(s);
  });
  it('an empty column and an empty chart do not make a NaN', () => {
    sane(html(h(ColumnChart, { categories: ['Θ1', 'Θ2'], series, percent: true })));
    sane(html(h(ColumnChart, { categories: [], series: [], percent: true })));
    sane(html(h(ColumnChart, { categories: ['A'], series: [{ key: 'a', name: 'x', values: [0] }], percent: true })));
    const t = html(h(ColumnChart, { categories: ['Θ1'], series, percent: true, initialTable: true }));
    expect(t).toContain('75%');
    expect(t).not.toContain('Σύνολο');
  });
  it('percent without stacks is ignored; 60 categories draw', () => {
    expect(html(h(ColumnChart, { categories: ['Θ1'], series, percent: true, stacked: false }))).not.toContain(
      'Ποσοστά',
    );
    const big = html(
      h(ColumnChart, {
        categories: many(60),
        series: [{ key: 'a', name: 'a', values: many(60).map((_, i) => i) }],
        percent: true,
        width: 900,
      }),
    );
    expect(count(big, /class="chart__mark"/g)).toBe(60);
    sane(big);
  });
});

describe('MoreChart: each kind on an empty table, one value and big data', () => {
  it('stacked100', () => {
    const empty = html(h(MoreChart, { ...props, kind: 'stacked100', t: table([], [], []) }));
    expect(svgs(empty)).toBe(1);
    sane(empty);
    const one = html(h(MoreChart, { ...props, kind: 'stacked100', t: table(['Θ1'], ['Ναι'], [[4]]) }));
    expect(one).toContain('Ναι: 100% (4 στρατιώτες)');
    const big = html(
      h(MoreChart, {
        ...props,
        kind: 'stacked100',
        t: table(
          many(60),
          ['x', 'y'],
          many(60).map((_, i) => [i, 60 - i]),
        ),
      }),
    );
    expect(count(big, /class="chart__mark"/g)).toBe(60);
    sane(big);
  });
  it('pie', () => {
    const empty = html(h(MoreChart, { ...props, kind: 'pie', t: table([], ['x'], []) }));
    expect(svgs(empty)).toBe(1);
    sane(empty);
    const one = html(h(MoreChart, { ...props, kind: 'pie', t: table(['Θ1'], ['x'], [[7]]) }));
    expect(one).toContain('Θ1 100%');
    const five = html(h(MoreChart, { ...props, kind: 'pie', t: table(many(5), ['x'], [[5], [4], [3], [2], [1]]) }));
    expect(count(five, /class="chart__slice/g)).toBe(5);
    sane(five);
  });
  it('dots', () => {
    const empty = html(h(MoreChart, { ...props, kind: 'dots', t: table([], ['Σεπ', 'Δεκ'], []) }));
    expect(svgs(empty)).toBe(1);
    sane(empty);
    const two = table(
      ['Θ1', 'Θ2'],
      ['Σεπ', 'Δεκ'],
      [
        [91, 87],
        [84, 88],
      ],
    );
    const off = html(h(MoreChart, { ...props, kind: 'dots', t: two }));
    expect(off).toContain('Ο άξονας ξεκινά από το 0.');
    expect(off).toContain('aria-pressed="false"');
    expect(off).not.toContain('από 8');
    const on = html(h(MoreChart, { ...props, kind: 'dots', t: two, near: true, unit: '%' }));
    expect(on).toMatch(/από \d+%/);
    expect(on).toContain('aria-pressed="true"');
    const big = html(
      h(MoreChart, {
        ...props,
        kind: 'dots',
        t: table(
          many(60),
          ['a', 'b'],
          many(60).map((_, i) => [i, i + 1]),
        ),
      }),
    );
    expect(svgs(big)).toBe(1);
    sane(big);
  });
  it('dist: a wait line until it is made, then the bars, the note and the people behind each bar', () => {
    expect(html(h(MoreChart, { ...props, kind: 'dist', t: table([], [], []), dist: null }))).toContain('Υπολογισμός…');
    const person = table(many(5), ['x'], [[1], [2], [2], [3], [9]]);
    person.rows = person.rows.map((r, i) => ({ key: 'p:' + (i + 1), label: r.label }));
    const d = distOf(person, null);
    const s = html(h(MoreChart, { ...props, kind: 'dist', t: table([], [], []), dist: d }));
    expect(svgs(s)).toBe(1);
    expect(s).toContain('Χωρίς όσους έκαναν 0.');
    expect(count(s, /class="chart__mark"/g)).toBe(d.table.rows.length);
    sane(s);
    const empty = html(
      h(MoreChart, { ...props, kind: 'dist', t: table([], [], []), dist: distOf(table([], ['x'], []), null) }),
    );
    expect(svgs(empty)).toBe(1);
    sane(empty);
    const bigPerson = table(
      many(400),
      ['x'],
      many(400).map((_, i) => [i % 23]),
    );
    bigPerson.rows = bigPerson.rows.map((r, i) => ({ key: 'p:' + (i + 1), label: r.label }));
    const big = html(
      h(MoreChart, { ...props, kind: 'dist', t: table([], [], []), dist: distOf(bigPerson, bigPerson) }),
    );
    expect(count(big, /class="chart__mark"/g)).toBe(8);
    sane(big);
  });
});
