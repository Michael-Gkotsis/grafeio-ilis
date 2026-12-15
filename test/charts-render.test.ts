// Server render of the chart kit: aria-labels, number of marks, the table view holds the same numbers, no colour in the markup.
import { createElement as h, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  BarList,
  BarTable,
  ChartFrame,
  ColumnChart,
  LineChart,
  MonthMap,
  SmallMultiples,
  StatTile,
} from '../src/renderer/shared/ui/charts';

const html = (el: ReactElement) => renderToStaticMarkup(el);
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const days = ['01/12', '02/12', '03/12', '04/12', '05/12', '06/12', '07/12', '08/12'];
const sA = { key: 'a', name: 'Θ1', values: [90, 92, 91, 93, 95, 94, 92, 93] };
const sB = { key: 'b', name: 'Θ2', values: [88, 85, 87, 86, null, 89, 90, 91] };
const sC = { key: 'c', name: 'Θ3', values: [80, 82, 81, 83, 84, 85, 86, 87] };

/** No hex, rgb() or inline `fill`/`stroke`/`color`/`background` values; only `--w`, `--tx`, `--ty` may sit in `style`. */
function noColour(s: string): void {
  expect(s).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  expect(s).not.toMatch(/rgba?\(|hsla?\(/i);
  expect(s).not.toMatch(/\s(fill|stroke)="(?!none)/);
  for (const m of s.matchAll(/style="([^"]*)"/g)) expect(m[1]).toMatch(/^(--[a-z]+:[^;]*;?)+$/);
}

describe('chart kit render', () => {
  it('ColumnChart: one mark group per category, total on top, legend for two series, same numbers in the table', () => {
    const el = (extra = {}) =>
      h(ColumnChart, {
        categories: ['Δε', 'Τρ', 'Τε'],
        series: [
          { key: 'x', name: 'Ένοπλες', values: [3, 4, 0] },
          { key: 'y', name: 'Άοπλες', values: [2, 1, 5] },
        ],
        title: 'Υπηρεσίες',
        ...extra,
      });
    const s = html(el());
    expect(s).toContain('aria-label="Υπηρεσίες"');
    expect(count(s, /class="chart__mark"/g)).toBe(3);
    expect(s).toContain('chart__legend');
    expect(s).toContain('>5<');
    expect(s).toContain('>6<');
    const t = html(el({ initialTable: true }));
    expect(t).not.toContain('<svg');
    expect(t).toContain('<td class="chart__num">3</td><td class="chart__num">2</td><td class="chart__num">5</td>');
    expect(t).toContain('<th scope="col" class="chart__num">Σύνολο</th>');
    expect(html(el({ stacked: false }))).toContain('chart__fill');
    noColour(s);
  });
  it('ColumnChart: one series has no legend; a 5th series folds into «Άλλα»', () => {
    const one = html(h(ColumnChart, { categories: ['a', 'b'], series: [{ key: 'x', name: 'Ένα', values: [1, 2] }] }));
    expect(one).not.toContain('chart__legend');
    const many = ['a', 'b', 'c', 'd', 'e', 'f'].map((k, i) => ({ key: k, name: k.toUpperCase(), values: [i + 1] }));
    const s = html(h(ColumnChart, { categories: ['x'], series: many }));
    expect(s).toContain('Άλλα');
    expect(s).toContain('chart-cx');
    expect(s).not.toContain('chart-c5');
  });
  it('LineChart: aria-label, a line and end marker per series, names at the ends, x ticks every 7th label', () => {
    const s = html(
      h(LineChart, {
        labels: days,
        series: [sA, sB, sC],
        title: 'Παρουσία',
        unit: '%',
        yMin: 80,
        yMax: 100,
        reference: { value: 90, label: 'Στόχος' },
      }),
    );
    expect(s).toContain('aria-label="Παρουσία"');
    expect(count(s, /class="chart__line chart-c\d"/g)).toBe(3);
    expect(count(s, /class="chart__dot"/g)).toBe(3);
    for (const n of ['Θ1', 'Θ2', 'Θ3']) expect(s).toContain(n);
    expect(s).toContain('Στόχος');
    expect(s).toContain('>01/12<');
    expect(s).toContain('>08/12<');
    expect(s).not.toContain('>07/12<');
    noColour(s);
  });
  it('LineChart, BarList, MonthMap, SmallMultiples: the table view holds the same numbers', () => {
    const line = html(h(LineChart, { labels: days, series: [sA, sB], unit: '%', initialTable: true }));
    expect(line).toContain('<td class="chart__num">92,0%</td>'.replace('92,0', '92'));
    expect(line).toContain('<td class="chart__num">–</td>');
    expect(html(h(BarList, { rows: [{ key: 'p', label: 'ΝΙΚΑΣ', value: 5.25 }], initialTable: true }))).toContain(
      '<td class="chart__num">5,3</td>',
    );
    const map = html(h(MonthMap, { year: 2026, month: 12, values: [4, null, 2], initialTable: true }));
    expect(map).toContain('<th scope="row">01/12/2026</th><td class="chart__num">4</td>');
    expect(html(h(SmallMultiples, { labels: days, series: [sA], unit: '%', initialTable: true }))).toContain(
      '<td class="chart__num">93%</td>',
    );
  });
  it('LineChart: a null breaks the line instead of drawing zero', () => {
    const s = html(h(LineChart, { labels: days, series: [sB] }));
    expect((s.match(/class="chart__line[^"]*" d="([^"]*)"/) ?? [])[1].match(/M/g)?.length).toBe(2);
  });
  it('BarList: a row per bar, values at the end, the average line named in Greek style', () => {
    const rows = [
      { key: 'p', label: 'ΝΙΚΑΣ Α.', value: 7 },
      { key: 'q', label: 'ΓΕΩΡΓΙΟΥ Κ.', value: 3 },
    ];
    const s = html(h(BarList, { rows, average: 5.3, title: 'Υπηρεσίες ανά άτομο' }));
    expect(count(s, /<path class="chart__fill/g)).toBe(2);
    expect(s).toContain('Μ.Ο. 5,3');
    expect(s).toContain('aria-label="Υπηρεσίες ανά άτομο"');
    noColour(s);
  });
  it('MonthMap: a cell per day, Monday first, legend, empty day without a step', () => {
    const vals = Array.from({ length: 31 }, (_, i) => (i === 3 ? null : i % 6));
    const s = html(h(MonthMap, { year: 2026, month: 12, values: vals, unit: 'υπηρεσίες' }));
    expect(count(s, /<rect class="mmap__cell/g)).toBe(31);
    expect(s).toContain('mmap__cell--none');
    expect(s.indexOf('>Δε<')).toBeLessThan(s.indexOf('>Κυ<'));
    expect(s).toContain('λιγότερες');
    expect(s).toContain('περισσότερες');
    expect(s).toContain('15/12/2026: 2 υπηρεσίες');
    noColour(s);
  });
  it('SmallMultiples: one small chart per series', () => {
    const s = html(h(SmallMultiples, { labels: days, series: [sA, sB, sC], unit: '%' }));
    expect(count(s, /class="smult__cell"/g)).toBe(3);
    noColour(s);
  });
  it('StatTile: number, change with ✓ or ⚠ for a status, sparkline needs two values', () => {
    const ok = html(
      h(StatTile, {
        label: 'Παρουσία',
        value: '93%',
        change: '+6 από την περασμένη εβδομάδα',
        status: { tone: 'ok' },
        spark: [1, 3, 2, 5],
      }),
    );
    expect(ok).toContain('93%');
    expect(ok).toContain('✓ +6 από την περασμένη εβδομάδα');
    expect(ok).toContain('stile__spark');
    expect(html(h(StatTile, { label: 'x', value: '1', change: 'c', status: { tone: 'warn' } }))).toContain('⚠ c');
    expect(html(h(StatTile, { label: 'x', value: '1', spark: [1] }))).not.toContain('stile__spark');
    noColour(ok);
  });
  it('BarTable: bar length through --w only, status cell with its mark', () => {
    const s = html(
      h(BarTable, {
        rows: [
          { key: 'a', name: 'Α', value: 10, status: { tone: 'ok', text: '15/12' } },
          { key: 'b', name: 'Β', value: 5, status: { tone: 'warn', text: '05/12' } },
        ],
      }),
    );
    expect(s).toContain('✓ 15/12');
    expect(s).toContain('⚠ 05/12');
    expect(s).toContain('--w:100%');
    expect(s).toContain('--w:50%');
    noColour(s);
  });
  it('ChartFrame: the «Πίνακας» switch shows only with a table, and the table view replaces the chart', () => {
    const table = { head: ['Μέρα', 'Τιμή'], rows: [['01/12', '5,3']] };
    const withT = html(h(ChartFrame, { title: 'T', table }, h('svg', { id: 'chart-here' })));
    expect(withT).toContain('Πίνακας');
    expect(withT).toContain('chart-here');
    const asTable = html(h(ChartFrame, { title: 'T', table, initialTable: true }, h('svg', { id: 'chart-here' })));
    expect(asTable).not.toContain('chart-here');
    expect(asTable).toContain('<td class="chart__num">5,3</td>');
    expect(html(h(ChartFrame, { title: 'T' }))).not.toContain('Πίνακας');
  });
});
