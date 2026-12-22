// The chart kit: the pie, the dots, the columns in 100% mode and the line: each draws ONE `svg.chart__svg`, no NaN anywhere,
// the percent is written, the axis says where it starts.
import { createElement as h, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ColumnChart,
  DotPlot,
  LineChart,
  PieChart,
  dotsDomain,
  lineDomain,
  pieSlices,
} from '../src/renderer/shared/ui/charts';

const html = (el: ReactElement) => renderToStaticMarkup(el);
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const sane = (s: string) => {
  expect(s).not.toMatch(/NaN|Infinity|undefined/);
  expect(s).not.toMatch(/#[0-9a-f]{3,8}\b/i);
};
const svgs = (s: string) => count(s, /<svg[^>]*class="chart__svg"/g);
const many = (n: number) => Array.from({ length: n }, (_, i) => 'R' + i);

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

describe('the slices of a pie', () => {
  const part = (v: number, i = 0) => ({ key: 'k' + i, label: 'L' + i, value: v });
  it("one part is a whole circle; two to five parts add up to 100 and start at 12 o'clock", () => {
    const one = pieSlices([part(7)], 100, 100, 80);
    expect(one).toHaveLength(1);
    expect(one[0].pct).toBe(100);
    expect(one[0].path).not.toContain('NaN');
    for (const n of [2, 3, 4, 5]) {
      const s = pieSlices(
        Array.from({ length: n }, (_, i) => part(i + 1, i)),
        100,
        100,
        80,
      );
      expect(s).toHaveLength(n);
      expect(s.reduce((a, x) => a + x.pct, 0)).toBeCloseTo(100, 6);
      expect(s[0].path).toContain('L100 20');
      expect(s.every((x) => !/NaN|Infinity/.test(x.path + x.lx + x.ly))).toBe(true);
    }
  });
  it('a big slice takes the long arc; the label of a slice on the left is anchored at its end', () => {
    const [big, small] = pieSlices([part(90, 0), part(10, 1)], 100, 100, 80);
    expect(big.path).toContain('A80 80 0 1 1');
    expect(big.right).toBe(true);
    expect(small.right).toBe(false);
  });
  it('no total, negative and empty parts give no slice', () => {
    expect(pieSlices([], 0, 0, 10)).toEqual([]);
    expect(pieSlices([part(0)], 0, 0, 10)).toEqual([]);
    expect(pieSlices([part(-4, 0), part(2, 1)], 0, 0, 10).map((s) => s.key)).toEqual(['k1']);
  });
});

describe('the axis of the dots', () => {
  it('starts from 0 by default, the 0-100 domain for a percent', () => {
    const a = dotsDomain([88, 91, 85], '%');
    expect(a.min).toBe(0);
    expect(a.from).toBeUndefined();
    expect(a.max).toBe(100);
    expect(dotsDomain([3, 9, 5]).ticks[0]).toBe(0);
  });
  it('a near scale starts under the smallest value and says where («από 80»), never under 0', () => {
    const a = dotsDomain([88, 91, 85], '%', true);
    expect(a.from).toBeGreaterThan(0);
    expect(a.from).toBeLessThanOrEqual(85);
    expect(a.ticks[0]).toBe(a.from);
    expect(a.max).toBeGreaterThanOrEqual(91);
    // the values reach down to 0: nothing to cut
    expect(dotsDomain([0, 5, 9], '', true).from).toBeUndefined();
    // all the same, and nothing at all
    expect(dotsDomain([80, 80], '', true).from).toBeLessThan(80);
    expect(dotsDomain([], '', true).min).toBe(0);
  });
});

describe('the domain of a line', () => {
  it('starts at 0', () => {
    expect(lineDomain([162, 154]).min).toBe(0);
  });
});

describe('the big line', () => {
  it('the end label says the day when asked, else the series name', () => {
    const props = { labels: ['01/12', '15/12'], series: [{ key: '__all', name: 'Σύνολο', values: [162, 154] }] };
    expect(renderToStaticMarkup(h(LineChart, { ...props, endDay: true }))).toContain('15/12:');
    expect(renderToStaticMarkup(h(LineChart, props))).toContain('Σύνολο <');
  });
});
