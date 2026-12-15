// L25.13a: the answer says the same as the chart, and a chart never starts above 0 without saying so.
//
// Purpose: behavior tests of `answerSay` (the line of the answer), `honestNote` (where the bars start) and the end label of
//   the big line chart. Was: the small pictures of the gallery (gone with the gallery; the big chart keeps `lineDomain`).
// Does NOT: draw the page (analyses-screen.test.ts) or check the engine (analytics-*.test.ts).
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import { READY, questionQuery } from '../src/core/analytics/questions';
import { honestNote, answerSay } from '../src/renderer/pages/analyses/model/say';
import { LineChart, lineDomain } from '../src/renderer/shared/ui/charts';
import { fakeState } from './fixtures';

const TODAY = '2026-10-15';
const state = fakeState(16);
const table = (labels: string[], totals: number[]) => ({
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

describe('the line of the answer', () => {
  it('names the biggest and the smallest group and the mean of the groups', () => {
    expect(answerSay(table(['Θ7', 'Θ1', 'Θ5'], [42, 36, 33]))).toBe(
      'Το μεγαλύτερο: Θ7 (42). Το μικρότερο: Θ5 (33). Μέσος όρος των ομάδων: 37.',
    );
  });
  it('says the total for one row, nothing for no row, and «ίδιο» when every group is equal', () => {
    expect(answerSay(table(['Σύνολο'], [16]))).toBe('Σύνολο: 16.');
    expect(answerSay(table([], []))).toBe('');
    expect(answerSay(table(['a', 'b'], [4, 4]))).toBe('Όλες οι ομάδες έχουν 4.');
  });
  it('every ready question gives a line with no NaN', () => {
    for (const q of READY) {
      const r = runQuery(state, questionQuery(q, TODAY));
      if (r.ok) expect(answerSay(r)).not.toMatch(/NaN|undefined/);
    }
  });
});

describe('the honest note', () => {
  it('bars, columns, stacks and lines say they start from 0; a table or a number says nothing', () => {
    for (const k of ['bars', 'columns', 'stacked', 'line'] as const) expect(honestNote(k)).toContain('0');
    expect(honestNote('table')).toBe('');
    expect(honestNote('tiles')).toBe('');
  });
  it('the big line has a domain that starts at 0', () => {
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
