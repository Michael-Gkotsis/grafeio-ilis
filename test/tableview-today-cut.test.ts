// @vitest-environment jsdom
// The table of a card of «Σήμερα» in a narrow card: the columns that do not fit are named in the one link.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CardTable } from '../src/renderer/pages/tableview/model/todayTable';
import { TodayTable } from '../src/renderer/pages/tableview/ui/today/TodayTable';

/** The box of the card in px; every column of the table (the row names too) takes 100. */
let room = 500;

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => room);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.querySelectorAll('thead th').length * 100;
  });
});
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const table = (more: number): CardTable => ({
  rowHead: 'Θάλαμος',
  head: ['Δύναμη', 'Παρόντες', 'Απόντες', 'Ελεύθεροι'],
  words: [false, false, false, false],
  rows: [{ key: '1', label: 'Θ1', cells: ['10', '9', '1', '5'] }],
  total: null,
  more,
  line: 'line',
});

/** The headings and the links that a card of `width` px shows. */
function drawn(width: number, more = 0) {
  room = width;
  const host = document.createElement('div');
  const root = createRoot(host);
  act(() => root.render(React.createElement(TodayTable, { table: table(more), label: 'x', onOpen() {} })));
  const out = {
    heads: [...host.querySelectorAll('thead th')].map((h) => h.textContent),
    links: [...host.querySelectorAll('button')].map((b) => b.textContent),
  };
  act(() => root.unmount());
  return out;
}

describe('a card that is too narrow', () => {
  it('shows no link when everything fits', () => {
    expect(drawn(500).links).toEqual([]);
  });
  it('says how many columns it leaves out', () => {
    expect(drawn(300)).toEqual({
      heads: ['Θάλαμος', 'Δύναμη', 'Παρόντες'],
      links: ['Όλος ο πίνακας (2 στήλες ακόμα)'],
    });
    expect(drawn(400).links).toEqual(['Όλος ο πίνακας (1 στήλη ακόμα)']);
  });
  it('says lines and columns in one link', () => {
    expect(drawn(400, 3).links).toEqual(['Όλος ο πίνακας (3 γραμμές και 1 στήλη ακόμα)']);
    expect(drawn(500, 3).links).toEqual(['Δες και τις άλλες 3 γραμμές']);
  });
});
